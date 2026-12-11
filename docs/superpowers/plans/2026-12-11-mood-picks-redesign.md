# Mood-picks redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild CineTerminal as a mood-plus-taste movie picker: two mood sliders, one confident pick with a reason, four alternatives, and a "Your taste" page, on an Indian-first catalogue.

**Architecture:** A nightly Python sync writes one static `public/india_movies.json` with mood scores. The React app loads it, keeps the user profile in versioned `localStorage`, and ranks films in the browser with a pure, unit-tested engine (`src/engine/`). The Worker only serves static assets.

**Tech Stack:** React 18, Vite 5, plain CSS with tokens (Tailwind removed), Framer Motion (already installed), Vitest (new dev dependency, free), Python 3.12 + pytest (new, free), Cloudflare Workers static assets, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-mood-picks-redesign-design.md`

## Global Constraints

- Zero running cost: no paid APIs, no AI at runtime, no new paid services.
- All work on branch `redesign/mood-picks`; nothing merged to `main` without owner approval.
- Node >= 22.12 (existing `engines`), Python 3.12 in CI.
- User data only in `localStorage`; key `cineterminal:v2`; old keys ignored.
- Footer must include: "This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data provided by JustWatch."
- Copy: sentence case, no exclamation marks, no emoji in UI, no middle-dot meta strings, no tracked capitals, no italics, no invented numbers.
- Tokens from spec §8 verbatim: bg `#141213`, surface `#1c1a1b`, surface-2 `#242122`, text `#f2ece4`, text-2 `#bdb3a8`, muted `#8f867c`, accent `#e9a23b`, on-accent `#1b1206`; Instrument Serif + Manrope (400/500/600); radii 10/14/8; 4px spacing scale; durations 150/200/300 ms; `transform`/`opacity` animation only.
- Every interactive element has instant `:focus-visible`; `prefers-reduced-motion` fallback; `overflow-x: clip` on html and body; works at 390 px wide; WCAG AA contrast.
- Formula constants (spec §6) live only in `src/engine/config.js`.

## Review Focus

1. **Every film excluded** (all seen, or no film on the user's apps near the mood): home must show a plain message with an "Include films on other apps" toggle, never a blank or a crash. Test in Task 3 and Task 7.
2. **Catalogue fails to load** (offline, 404, bad JSON): show the bundled fallback catalogue and a quiet note. Test in Task 5.
3. **Corrupt or old `localStorage`** (invalid JSON, wrong version): start a fresh profile without throwing. Test in Task 4.
4. **Film missing poster, runtime, director or IMDb rating**: scoring and rendering still work; quality uses the catalogue mean; the poster slot shows the title in the display face. Test in Task 3 and Task 7.
5. **User marks a film they then want back** (undo in history): removing a signal restores the film to ranking immediately. Test in Task 4.

---

## File structure

```
scripts/
  sync_india_movies.py        modify: Indian-first ids, cast, mood scores
  mood.py                     create: compute_mood(), load_overrides()
  mood_weights.json           create: genre/keyword weight table
  tests/test_mood.py          create
  tests/test_sync_ids.py      create
data/mood_overrides.json      create: {} (owner fills later)
data/owner_ratings.json       exists
src/engine/
  config.js                   constants from spec §6
  features.js                 buildIndex(movies) → vectors with IDF
  profile.js                  tasteVector(), signal weights, decay
  score.js                    scoreAll(), mmrPick()
  reason.js                   reasonFor()
  *.test.js                   one per module
scripts/tune.mjs              create: offline check on owner ratings
src/state/profile.js          load/save/versioned profile + actions
src/state/catalog.js          loadCatalog() with fallback
src/styles/tokens.css, base.css
src/screens/Onboarding.jsx, Tonight.jsx, Taste.jsx
src/components/MoodSliders.jsx, PickCard.jsx, AltRow.jsx, Poster.jsx (rewrite), MoodMap.jsx, Footer.jsx
src/App.jsx                   rewrite: routes between screens
removed: Dashboard*, ConstellationGraph, DetailDrawer, MovieCard, NextMoviePicker, ProfilePanel, OnboardingDeck, SubsStep, shared.jsx, hooks/, lib/ (except poster.js logic moved into Poster.jsx), Tailwind config, worker /api/movies route
```

---

### Task 1: Sync builds an Indian-first catalogue with mood scores

**Files:**
- Create: `scripts/mood.py`, `scripts/mood_weights.json`, `data/mood_overrides.json`, `scripts/tests/test_mood.py`, `scripts/tests/test_sync_ids.py`
- Modify: `scripts/sync_india_movies.py`, `scripts/requirements.txt` (add `pytest>=8`), `.github/workflows/sync-data.yml`

**Interfaces:**
- Produces: each movie in `public/india_movies.json` gains `cast: string[]` (top 3), `original_title: string`, `load: number`, `intensity: number` (0..1, 2 decimals). Existing fields unchanged.
- `compute_mood(genres: list[str], themes: list[str], runtime: int, weights: dict) -> tuple[float, float]`
- `load_overrides(path: str) -> dict[str, dict]` keyed by imdb_id
- `apply_overrides(movie: dict, overrides: dict) -> dict` replaces `load`/`intensity` when `movie["imdb_id"]` is a key
- `indian_ids(client: Tmdb, pages_per_lang: int) -> list[int]`

- [ ] **Step 1: Write failing tests** in `scripts/tests/test_mood.py`:
  - `test_comedy_family_is_easy_and_calm`: `compute_mood(["Comedy","Family"], [], 100, W)` → both values `< 0.35`.
  - `test_thriller_mystery_is_demanding_and_intense`: `["Thriller","Mystery"]`, runtime 140 → both `> 0.65`.
  - `test_values_clamped`: ten thriller-type genres → both `<= 1.0`; ten comedy-type → both `>= 0.0`.
  - `test_keyword_raises_load`: `themes=["nonlinear-timeline"]` gives higher load than `themes=[]`, same genres.
  - `test_override_wins`: a movie whose imdb_id is in overrides takes the override values exactly.
  
  `W` is loaded from `scripts/mood_weights.json`. Format: `{"base":[0.4,0.4], "genres":{"Thriller":[0.25,0.3],...}, "themes":{"nonlinear-timeline":[0.15,0]...}, "runtime_per_min_over_120":0.0033}`. Start genre values from the mockup table: Thriller .25/.3, Mystery .3/.2, Crime .2/.25, Horror .05/.4, Action −.05/.3, War .2/.3, Science Fiction .2/.15, Drama .15/0, History .2/0, Comedy −.25/−.2, Family −.25/−.25, Romance −.15/−.2, Animation −.15/−.1, Music −.15/−.15, Adventure −.05/.1, Fantasy 0/.05. Themes: nonlinear-timeline .15/0, political .15/.05, philosophy .2/0, twist-ending .1/.1, friendship −.05/−.1, road-trip −.05/−.1, feel-good −.1/−.15.
- [ ] **Step 2:** Run `python -m pytest scripts/tests -q` → FAIL (module missing).
- [ ] **Step 3:** Implement `scripts/mood.py`: start from `base`, add genre and theme deltas, add `(runtime-120)*runtime_per_min_over_120` to load, clamp to [0,1], round to 2 dp.
- [ ] **Step 4:** Write `test_sync_ids.py::test_indian_ids_dedupes_and_orders` with a fake client returning overlapping discover pages for two languages; assert unique ids in first-seen order. Run → FAIL.
- [ ] **Step 5:** In `sync_india_movies.py`: add `Tmdb.discover(params) -> dict`; add `indian_ids()` calling `/discover/movie` with `with_origin_country=IN`, `with_original_language` in `hi, ta, te, ml, kn, bn, mr`, `watch_region=IN`, `with_watch_monetization_types=flatrate|free|ads`, `sort_by=popularity.desc`, `vote_count.gte=50`, `pages_per_lang` pages each. New flag `--indian-pages` (default 15). Final id list = `indian_ids` then `top_popular_ids` fill, deduped, capped at `--top` (new default 2000). In `to_movie` add `cast` (first 3 `credits.cast[].name`), `original_title`, and `load/intensity` via `compute_mood`, then apply overrides. Run tests → PASS.
- [ ] **Step 6:** Workflow: run `python -m pytest scripts/tests -q` before the build; change build command to `--top 2000 --indian-pages 15`; add sanity check `indian = sum(m["language"] in {"hi","ta","te","ml","kn","bn","mr"})` and fail if `indian < len(movies)*0.5` (spec target 70%; 50% is the refuse-to-commit floor); keep existing checks.
- [ ] **Step 7:** Local run without network is not required; commit.
  ```bash
  git add scripts data/mood_overrides.json .github/workflows/sync-data.yml
  git commit -m "sync: Indian-first catalogue, cast and mood scores"
  ```

### Task 2: Test tooling and engine config

**Files:**
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)
- Create: `src/engine/config.js`, `src/engine/features.js`, `src/engine/features.test.js`

**Interfaces:**
- `config.js` exports `WEIGHTS = {taste:.5, mood:.3, quality:.15, fresh:.05}`, `FEATURE_WEIGHTS = {genre:3, theme:1.5, director:2, cast:1, language:.5}`, `SIGNAL = {loved:2, liked:1, disliked:-1, skipped:-.2, chosen:.5}`, `HALF_LIFE_DAYS = 180`, `SKIP_DAYS = 7`, `BAYES_M = 5000`, `MMR_LAMBDA = .7`, `LONG_GAP_DAYS = 14`, `ALT_COUNT = 4`.
- `buildIndex(movies: Movie[]) -> { vec: Map<id, Map<token, number>>, idf: Map<token, number> }`. Tokens: `g:<genre>`, `t:<theme>`, `d:<director>`, `c:<cast name>`, `l:<language>`; multi-word values stay one token. Value = feature weight × idf, where `idf = log(N / df) + 1`.
- `cosine(a: Map, b: Map) -> number`.

- [ ] **Step 1:** Install: `npm i -D vitest` ; verify `npx vitest --version` prints a version.
- [ ] **Step 2:** Tests in `features.test.js`: `"Kiran Rao"` and `"Rajkumar Rao"` produce different tokens; a token present in every film has idf 1; `cosine` of a vector with itself is 1, with an empty map is 0; a film with no director/cast still gets a vector. Run `npm test` → FAIL.
- [ ] **Step 3:** Implement `config.js` and `features.js`. Run `npm test` → PASS.
- [ ] **Step 4:** Commit `feat(engine): config and feature vectors`.

### Task 3: Scoring, diversity and reasons

**Files:** Create `src/engine/profile.js`, `score.js`, `reason.js` and matching `*.test.js`.

**Interfaces:**
- Consumes: `buildIndex`, `cosine`, config constants.
- `Signal = { id: string, kind: 'loved'|'liked'|'disliked'|'skipped'|'chosen', at: number /* ms epoch */ }`
- `tasteVector(signals: Signal[], index, now: number) -> Map` — Σ SIGNAL[kind] × 0.5^(ageDays/HALF_LIFE_DAYS) × vec. A `liked`/`disliked` for the same id replaces its `chosen`.
- `scoreAll({ movies, index, signals, mood:{load,intensity}, apps: string[], includeOtherApps: boolean, now }) -> Array<{ movie, score, parts:{taste,mood,quality,fresh} }>` sorted desc. Excludes ids with any loved/liked/disliked signal, ids skipped within SKIP_DAYS, and (unless `includeOtherApps`) films whose `platforms.flatrate ∪ platforms.free` share nothing with `apps` (`"free"` in apps matches any film with a free platform). taste = `(cosine+1)/2` when profile non-empty, else 0. mood = `1 − hypot(Δload, Δintensity)/√2`. quality = Bayesian `(v·R + m·C)/(v+m)` min-max scaled over catalogue; missing rating → C. fresh = `1/(1+timesShown)` with `timesShown` from a `shown: Record<id, number>` arg (default `{}`).
- `mmrPick(ranked, index, count: number, lambda: number) -> ranked[]` — first = top; each next maximises `λ·score − (1−λ)·max cosine to chosen`.
- `reasonFor({ movie, mood, signals, index, moviesById, platform }) -> string` — names up to 2 loved films with highest cosine to `movie`, mood words (`tired/okay/sharp`, `calm/in between/thrilled` at thresholds .34/.67), and platform. Template: `Because you loved {A} and {B}, and you're {head} and want {feel}: {genres}. On your {platform}.` When no loved film exists: `You're {head} and want {feel}: {genres}, rated {imdb} on IMDb.` Omit the rating clause if missing. No exclamation marks.

- [ ] **Step 1:** Tests:
  - `profile.test.js`: a 180-day-old loved signal weighs exactly half a fresh one; `chosen` then `liked` on same id counts only `liked`.
  - `score.test.js`: seen films excluded; skip 3 days ago excluded, 8 days ago included; app filter keeps a Netflix film for `apps=['Netflix']` and drops a Zee5 film; `includeOtherApps:true` keeps it; movie with `imdb_rating:null` gets quality equal to the mean film's; empty signals → every `parts.taste === 0`; when all films are excluded returns `[]`; mood (0,0) ranks a film at (0.1,0.1) above one at (0.9,0.9) with equal other parts.
  - `mmr` test: given two near-identical top films and one different third, `mmrPick(...,2,.7)` returns top + the different one.
  - `reason.test.js`: output contains loved title and platform; contains no `!` and no `·`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS. **Step 5:** Commit `feat(engine): scoring, MMR and reasons`.

### Task 4: Profile state

**Files:** Create `src/state/profile.js`, `src/state/profile.test.js`.

**Interfaces:**
- `Profile = { v: 2, apps: string[], signals: Signal[], shown: Record<string, number>, mood: {load:number,intensity:number}, lastVisit: number|null, lastChosen: string|null, onboarded: boolean }`
- `loadProfile(storage = localStorage) -> Profile` (fresh default on missing, bad JSON or `v !== 2`; default mood `{load:.5,intensity:.5}`)
- `saveProfile(p, storage = localStorage) -> void`
- `addSignal(p, id, kind, now) -> Profile`, `removeSignal(p, id) -> Profile` (removes all signals for id), `markShown(p, id) -> Profile`
- `startMood(p, now) -> {load, intensity}` — returns `p.mood`, but if `lastVisit` older than LONG_GAP_DAYS sets `intensity` to `max(p.mood.intensity, .8)`.
- `useProfile()` React hook: `[profile, update(fn)]`, persists on every update.

- [ ] Tests: corrupt JSON → default; `v:1` → default; `removeSignal` makes the film eligible in `scoreAll` again (import Task 3); long-gap nudge at 15 days and not at 13. Run → FAIL → implement → PASS → commit `feat(state): versioned profile`.

### Task 5: Catalogue loading

**Files:** Create `src/state/catalog.js`, `src/state/catalog.test.js`. Keep `src/data/india_movies_mock.json` as fallback.

**Interfaces:** `loadCatalog(fetchFn = fetch) -> Promise<{ movies: Movie[], source: 'live'|'fallback' }>` — fetch `/india_movies.json`; on network error, non-200, bad JSON or `movies.length === 0` return the mock with `source:'fallback'`. Add `load`/`intensity` values by hand to the 25 mock films in the JSON (dev data only).

- [ ] Tests: 404 → fallback; thrown error → fallback; valid → live. FAIL → implement → PASS → commit `feat(state): catalogue loader with fallback`.

### Task 6: Design system and shell

**Files:** Create `src/styles/tokens.css`, `src/styles/base.css`, `src/components/Footer.jsx`. Rewrite `src/index.css` to import both, `src/main.jsx`, `src/App.jsx`. Delete `tailwind.config.js`, `postcss.config.js`; remove `tailwindcss`, `postcss`, `autoprefixer` from devDependencies. Add Google Fonts link (Instrument Serif, Manrope 400/500/600) to `index.html` with meta description "Mood dials and one confident movie pick for tonight".

**Interfaces:** `App` holds `{catalog, profile}`; routes by hash: `#/` Tonight (or Onboarding if `!profile.onboarded`), `#/taste` Taste. Nav: wordmark "CineTerminal", links "Tonight", "Your taste".

- [ ] Port tokens from the reference mockup `cineterminal-redesign/home-v2.template.html` (`:root` block and base rules) exactly. Add Hallmark stamp + critique lines at the top of `tokens.css` as in the mockup.
- [ ] Verify: `npm run build` succeeds; `npm run dev` shows nav and footer with the TMDB/JustWatch notice; `grep -r "#[0-9a-fA-F]\{6\}" src --include=*.jsx` returns nothing. Commit `feat(ui): tokens, base styles and shell`.

### Task 7: Tonight screen

**Files:** Create `src/screens/Tonight.jsx`, `src/components/MoodSliders.jsx`, `PickCard.jsx`, `AltRow.jsx`; rewrite `src/components/Poster.jsx` (TMDB `w500`/`w342` from `poster_path`, title-in-display-face fallback on missing or error).

**Behaviour (spec §7):**
- Sliders: native `<input type=range>` 0–100, labels "How’s your head today?" (Tired/Sharp) and "What do you want to feel?" (Calm/Thrilled), `aria-valuetext` the current word. Start value from `startMood()`. Save mood on change.
- Ranking: `mmrPick(scoreAll(...), index, 1 + ALT_COUNT, MMR_LAMBDA)`; first is the pick. Tapping an alternative pins it as pick until sliders move.
- Pick card: poster, title (h1), facts list (year, runtime `2h 05m`, "On your {platform}"), ticket-stub reason, buttons "Watch on {platform}" (primary, opens platform search link in new tab, records `chosen`, sets `lastChosen`), "Not tonight" (records `skipped`), "Seen it" (opens a two-button choice "Liked it" / "Not for me" → `liked`/`disliked`).
- Return visit: if `lastChosen` has no liked/disliked signal, show one line above the sliders: "Did you watch {title}?" with "Liked it", "Not for me", "Didn’t watch" (clears `lastChosen`).
- Empty state: "Nothing on your apps fits this mood yet." plus a button "Include other apps" (sets `includeOtherApps`); films then show "Needs {platform}".
- Motion: pick poster cross-fade (out 150 ms ease-in, in 300 ms ease-out); alternatives re-order with Framer Motion `layout` (300 ms ease-out). Reduced motion: no animation.
- Mark the pick as shown (`markShown`) once per slider settle (debounce 600 ms).

- [ ] Component test (`Tonight.test.jsx`, Vitest + `@testing-library/react` + `jsdom` as dev deps): with all films seen, the empty-state text renders; clicking "Not tonight" changes the h1. FAIL → implement → PASS.
- [ ] Manual: `npm run dev`, drag sliders, confirm re-rank. Commit `feat(ui): Tonight screen`.

### Task 8: Onboarding

**Files:** Create `src/screens/Onboarding.jsx`, `src/data/onboarding_films.json` (≈40 well-known films, ≥ 28 Indian, each `{imdb_id, title, year, poster_path}`; resolve against catalogue by `imdb_id`).

**Behaviour:** Step 1 apps (Netflix, Amazon Prime Video, JioHotstar, Zee5, SonyLIV, "Free only"), Continue disabled until one chosen. Step 2 poster wall + search over the catalogue; pick exactly 3 → `loved` signals. Step 3 five swipe cards with buttons "Liked it", "Not for me", "Haven’t seen" (no signal) and "Skip"; keyboard: ←/→. Finish sets `onboarded:true` and goes to Tonight. Under 45 seconds for a decisive user.

- [ ] Test: completing step 2 with 3 picks produces 3 `loved` signals; "Haven’t seen" produces none. Commit `feat(ui): onboarding`.

### Task 9: Your taste page

**Files:** Create `src/screens/Taste.jsx`, `src/components/MoodMap.jsx`, `src/engine/describe.js` + test.

**Interfaces:** `describeTaste(signals, moviesById) -> string[]` — up to 3 sentences from top weighted genres/themes/directors among loved+liked minus disliked, e.g. "You love warm friendship stories and big, clever science fiction." Phrases come from a fixed genre→phrase map in `describe.js`; no generated text.

**Behaviour:** taste sentences; MoodMap (SVG, x = load, y = intensity, seen films as labelled dots, axes "Easy on the brain → Makes you think", "Soothing → Thrilling"); history grouped Loved / Liked / Not for me with "Undo" (`removeSignal`); edit apps; "Reset everything" with a confirm step.

- [ ] Test: `describeTaste([], …)` returns the empty-state sentence "Rate a few films and your taste shows up here."; with loved comedies the output mentions comedy's phrase. Commit `feat(ui): Your taste page`.

### Task 10: Offline tuning check

**Files:** Create `scripts/tune.mjs`.

**Behaviour:** `node scripts/tune.mjs` loads `public/india_movies.json` and `data/owner_ratings.json`, matches by title+year (±1), reports unmatched titles. For 3 random splits: train profile on two-thirds (`love`→loved, `like`→liked), score held-out rated films with neutral mood (.5,.5) and `includeOtherApps:true` without exclusion of held-out ids, print mean rank of loved vs liked and the share of pairs where loved outranks liked. Pass threshold printed: share ≥ 0.6.

- [ ] Run it; if below 0.6, adjust only `config.js` values, re-run, and record the final numbers in the spec §12. Commit `chore: tuning check and results`.

### Task 11: Remove the old app and the API route

**Files:** Delete files listed under "removed" in the file structure; delete `d3` and `lucide-react` dependencies if unused (`grep -r "from 'd3'\|lucide" src`); `worker/index.js` → only `return env.ASSETS.fetch(request)`; update `README.md` (features, data, run, deploy, attribution) to the new app.

- [ ] Verify: `npm test` PASS, `npm run build` PASS, `npx wrangler deploy --dry-run` PASS. Commit `chore: remove old dashboard and API route`.

### Task 12: Verification loop

- [ ] `node C:/Users/Kishan/.claude/skills/hallmark/scripts/sloplint.mjs --url http://localhost:5173/ --render --scope app` (dev server running); fix every FAIL; waive REFLEX only with a written reason in `tokens.css`.
- [ ] Browser check at 1440 and 390 wide on Onboarding, Tonight, Taste: no horizontal overflow, no clipped text, posters load, no console errors, focus visible on every control, sliders operable by keyboard.
- [ ] One fix batch, one confirming round. Commit `fix(ui): verification pass`.
- [ ] Push the branch only after the owner says so; open a PR to `main` for review.
