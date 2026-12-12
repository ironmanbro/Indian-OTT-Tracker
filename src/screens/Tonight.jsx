import { useEffect, useMemo, useRef, useState } from 'react';
import { buildIndex } from '../engine/features.js';
import { scoreAll, browse } from '../engine/score.js';
import { reasonFor } from '../engine/reason.js';
import { MAP_COUNT } from '../engine/config.js';
import { addSignal, markShown, startMood, noFilters, toggleSaved } from '../state/profile.js';
import MoodSliders from '../components/MoodSliders.jsx';
import PickCard from '../components/PickCard.jsx';
import GenreFilter from '../components/GenreFilter.jsx';
import FlipCard from '../components/FlipCard.jsx';
import MoodMap from '../components/MoodMap.jsx';
import '../styles/tonight.css';
import '../styles/taste.css';

const VERDICT = new Set(['loved', 'liked', 'disliked']);
const FIRST = 12;
const SEARCH = {
  Netflix: 'https://www.netflix.com/search?q=',
  'Amazon Prime Video': 'https://www.primevideo.com/search?phrase=',
  JioHotstar: 'https://www.hotstar.com/in/explore?search_query=',
  Zee5: 'https://www.zee5.com/search?q=',
  SonyLIV: 'https://www.sonyliv.com/search?searchTerm=',
};
const shortName = (p) => (p === 'Amazon Prime Video' ? 'Prime Video' : p);

export function platformFor(movie, apps) {
  const { flatrate = [], free = [] } = movie.platforms || {};
  const mine = [...flatrate, ...free].find((p) => apps.includes(p));
  const freeOnly = !mine && apps.includes('free') && free[0];
  const raw = mine || freeOnly || flatrate[0] || free[0] || '';
  const name = shortName(raw);
  const label = !raw ? '' : mine ? `On your ${name}` : freeOnly ? `Free on ${name}` : `Needs ${name}`;
  const url = SEARCH[raw]
    ? SEARCH[raw] + encodeURIComponent(movie.title)
    : 'https://www.google.com/search?q=' + encodeURIComponent(`${movie.title} ${movie.year ?? ''} watch online India`);
  return { name, label, url };
}

// movies: the candidates (films or shows). library: everything loaded, so ratings carry across the two.
export default function Tonight({ catalog: { movies }, library = movies, kind = 'films', profile, update }) {
  const index = useMemo(() => buildIndex(library), [library]);
  const moviesById = useMemo(() => new Map(library.map((m) => [m.id, m])), [library]);
  const [mood, setMood] = useState(() => startMood(profile, Date.now()));
  const [now] = useState(Date.now);
  // Freshness uses the counts from page load, so marking the pick shown never flips it mid-view.
  const [shown] = useState(profile.shown);
  const [askId] = useState(profile.lastChosen);
  const [pinned, setPinned] = useState(null);
  const [includeOtherApps, setIncludeOtherApps] = useState(false);
  const [flipped, setFlipped] = useState(null);
  const [more, setMore] = useState(false);
  const [query, setQuery] = useState('');
  const pickRegion = useRef(null);
  const filters = profile.filters || noFilters();

  useEffect(() => { update((p) => ({ ...p, lastVisit: Date.now() })); }, [update]); // update is stable, so this runs once on mount

  const scored = useMemo(
    () => scoreAll({ movies, index, signals: profile.signals, mood, apps: profile.apps, includeOtherApps, now, shown, filters }),
    [movies, index, profile.signals, profile.apps, mood, includeOtherApps, now, shown, filters],
  );
  const ranked = useMemo(() => browse(scored, index, filters), [scored, index, filters]);
  // a searched or map film may be outside the current filters, so fall back to the catalogue
  const top = (pinned && (scored.find((r) => r.movie.id === pinned) || (moviesById.has(pinned) && { movie: moviesById.get(pinned) }))) || ranked[0];
  const pick = top?.movie;
  const plat = pick && platformFor(pick, profile.apps);
  const grid = ranked.filter((r) => r.movie.id !== pick?.id).slice(0, 24);
  const q = query.trim().toLowerCase();
  const found = q.length < 2 ? [] : movies.filter((m) => m.title.toLowerCase().includes(q)).slice(0, 8);
  const card = (movie) => (
    <FlipCard
      key={movie.id} movie={movie} plat={platformFor(movie, profile.apps)}
      flipped={flipped === movie.id} onFlip={(on) => setFlipped(on ? movie.id : null)}
      onPick={choose} onVerdict={(id, kind) => { setFlipped(null); signal(id, kind); }}
      saved={profile.saved?.includes(movie.id) || false} onSave={(id) => update((p) => toggleSaved(p, id))}
    />
  );

  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    const t = setTimeout(() => pickRef.current && update((p) => markShown(p, pickRef.current.id)), 600);
    return () => clearTimeout(t);
  }, [mood.load, mood.intensity, update]);

  const onMood = (m) => {
    setMood(m);
    setPinned(null);
    update((p) => ({ ...p, mood: m }));
  };
  const onFilters = (f) => { setPinned(null); setMore(false); update((p) => ({ ...p, filters: f })); };
  const signal = (id, kind, extra = {}) => update((p) => ({ ...addSignal(p, id, kind, Date.now()), ...extra }));
  const decide = (kind) => { setPinned(null); signal(pick.id, kind); };
  const choose = (id) => {
    setPinned(id);
    setFlipped(null);
    setQuery('');
    pickRegion.current?.scrollIntoView?.({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  const asked = askId && profile.lastChosen === askId && moviesById.get(askId)
    && !profile.signals.some((s) => s.id === askId && VERDICT.has(s.kind));
  const filtered = filters.include.length > 0 || !!filters.lang || !!filters.short;

  return (
    <>
      {asked && (
        <p className="ask">
          Did you watch {moviesById.get(askId).title}?
          <button className="btn" onClick={() => signal(askId, 'liked')}>Liked it</button>
          <button className="btn" onClick={() => signal(askId, 'disliked')}>Not for me</button>
          <button className="btn" onClick={() => update((p) => ({ ...p, lastChosen: null }))}>Didn’t watch</button>
        </p>
      )}
      <MoodSliders mood={mood} onChange={onMood} />
      <div className="tools">
        <GenreFilter movies={movies} filters={filters} onChange={onFilters} />
        <input type="search" className="search" aria-label={`Search ${kind}`} placeholder={`Search ${kind}`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {q.length >= 2 && (
        <section className="more" aria-label="Search results">
          {found.length ? <div className="grid">{found.map(card)}</div> : <p className="status" role="status">Nothing by that name in the list.</p>}
        </section>
      )}
      <div ref={pickRegion} className="pick-anchor" />
      {pick ? (
        <>
          <PickCard
            movie={pick}
            plat={plat}
            reason={reasonFor({ movie: pick, mood, signals: profile.signals, index, moviesById, platformLabel: plat.label })}
            onWatch={() => signal(pick.id, 'chosen', { lastChosen: pick.id })}
            onSkip={() => decide('skipped')}
            onVerdict={decide}
            saved={profile.saved?.includes(pick.id) || false}
            onSave={() => update((p) => toggleSaved(p, pick.id))}
          />
          {grid.length > 0 && (
            <section className="more">
              <div className="row-head"><h2>More for this mood</h2><span>Click a poster to see more</span></div>
              <div className="grid">
                {grid.slice(0, more ? grid.length : FIRST).map((r) => card(r.movie))}
              </div>
              {!more && grid.length > FIRST && <button className="btn show-more" onClick={() => setMore(true)}>Show more</button>}
            </section>
          )}
          <section className="more map-section">
            <div className="row-head"><h2>Where tonight’s picks sit</h2><span>Click a dot to make it tonight’s pick</span></div>
            <MoodMap
              films={scored.slice(0, MAP_COUNT).map((r) => ({ movie: r.movie, kind: r.movie.id === pick.id ? 'current' : undefined }))}
              marker={mood} onSelect={choose}
              label={`Where the top ${Math.min(MAP_COUNT, scored.length)} films for this mood sit, from easy on the brain to makes you think, and from soothing to thrilling`}
            />
          </section>
        </>
      ) : (
        <section className="empty">
          <p>{includeOtherApps ? 'Nothing fits this mood yet. Try moving the sliders.' : 'Nothing on your apps fits this mood yet.'}</p>
          <div className="actions">
            {!includeOtherApps && <button className="btn" onClick={() => setIncludeOtherApps(true)}>Include other apps</button>}
            {filtered && <button className="btn" onClick={() => onFilters({ ...noFilters(), exclude: filters.exclude })}>Clear filters</button>}
          </div>
        </section>
      )}
    </>
  );
}
