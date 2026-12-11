# CineTerminal IN — mood-based movie picks

Pick tonight's movie from what is streaming in India. Set mood sliders and the app shows **one pick** with a short **reason**, plus a few alternatives. A **Your taste** page shows what the app has learned from your ratings.

## What it does
- **Tonight:** mood sliders produce one pick, a reason for it, and alternatives.
- **Onboarding:** you rate a set of films once so the app can learn your taste.
- **Your taste:** a summary of your profile and a mood map.
- Your profile is stored in the browser (`localStorage`). There are no accounts and no backend state.

## Data
- A nightly GitHub Action (`.github/workflows/sync-data.yml`, 02:17 UTC) runs `scripts/sync_india_movies.py` and commits `public/india_movies.json` when it changes. Cloudflare redeploys from that commit.
- Card backs show top cast and a short overview (trimmed to 280 characters) once the next nightly sync adds them; until then those lines are simply left out.
- The catalogue is Indian-first: titles streaming in India, built from TMDB data with IMDb ratings joined in.
- Each film gets mood scores. The weights are in `scripts/mood_weights.json`, and per-film corrections go in `data/mood_overrides.json` (keyed by IMDb id).
- Run `python scripts/rescore_mood.py` to recompute those scores in `public/india_movies.json` offline (re-run after editing weights or overrides).
- `src/data/india_movies_mock.json` and `src/data/onboarding_films.json` are bundled data used by the app.

## Run locally
```bash
npm install
npm run dev                      # Vite dev server
npm test                         # Vitest
npm run tune                     # offline check of the scoring against data/owner_ratings.json
python -m pytest scripts/tests   # Python script tests
```
To regenerate the catalogue by hand (needs a free TMDB key in the `TMDB_API_KEY` environment variable):
```bash
pip install -r scripts/requirements.txt
python3 scripts/sync_india_movies.py   # writes public/india_movies.json
```
The GitHub Action needs a repository secret named `TMDB_API_KEY` (Settings, Secrets and variables, Actions).

## Deploy to Cloudflare (Workers + static assets)
Deployment is unchanged: Workers Builds runs `npx wrangler deploy`, which runs `npm run build` (see `[build]` in `wrangler.toml`) and serves `dist/` through the `ASSETS` binding. `worker/index.js` only forwards requests to those assets. Node 22.12 or newer is required.

The project name in Cloudflare must match `name` in `wrangler.toml` (`indian-ott-tracker`).

**Cleanup:** the Worker no longer calls TMDB, so the `TMDB_API_KEY` secret in the Cloudflare dashboard (Settings, Variables and Secrets) is unused and can be removed. The GitHub Actions secret of the same name is still needed.

## Legal / attribution
- **TMDB:** the free API tier is for **non-commercial** use; commercial use needs a written agreement with TMDB. The app footer carries the required notice: "This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data provided by JustWatch."
- **IMDb:** ratings come from IMDb's free non-commercial datasets, for personal and non-commercial use only. Check their current terms and attribution wording.
