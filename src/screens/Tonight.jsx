import { useEffect, useMemo, useRef, useState } from 'react';
import { buildIndex } from '../engine/features.js';
import { scoreAll, mmrPick } from '../engine/score.js';
import { reasonFor } from '../engine/reason.js';
import { ALT_COUNT, MMR_LAMBDA } from '../engine/config.js';
import { addSignal, markShown, startMood } from '../state/profile.js';
import MoodSliders from '../components/MoodSliders.jsx';
import PickCard from '../components/PickCard.jsx';
import AltRow from '../components/AltRow.jsx';
import '../styles/tonight.css';

const VERDICT = new Set(['loved', 'liked', 'disliked']);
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

export default function Tonight({ catalog: { movies }, profile, update }) {
  const index = useMemo(() => buildIndex(movies), [movies]);
  const moviesById = useMemo(() => new Map(movies.map((m) => [m.id, m])), [movies]);
  const [mood, setMood] = useState(() => startMood(profile, Date.now()));
  const [now] = useState(Date.now);
  // Freshness uses the counts from page load, so marking the pick shown never flips it mid-view.
  const [shown] = useState(profile.shown);
  const [askId] = useState(profile.lastChosen);
  const [pinned, setPinned] = useState(null);
  const [includeOtherApps, setIncludeOtherApps] = useState(false);

  useEffect(() => { update((p) => ({ ...p, lastVisit: Date.now() })); }, [update]); // update is stable, so this runs once on mount

  const ranked = useMemo(
    () => mmrPick(
      scoreAll({ movies, index, signals: profile.signals, mood, apps: profile.apps, includeOtherApps, now, shown }),
      index, 1 + ALT_COUNT, MMR_LAMBDA,
    ),
    [movies, index, profile.signals, profile.apps, mood, includeOtherApps, now, shown],
  );
  const top = ranked.find((r) => r.movie.id === pinned) || ranked[0];
  const pick = top?.movie;
  const plat = pick && platformFor(pick, profile.apps);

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
  const signal = (id, kind, extra = {}) => update((p) => ({ ...addSignal(p, id, kind, Date.now()), ...extra }));
  const decide = (kind) => { setPinned(null); signal(pick.id, kind); };

  const asked = askId && profile.lastChosen === askId && moviesById.get(askId)
    && !profile.signals.some((s) => s.id === askId && VERDICT.has(s.kind));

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
      {pick ? (
        <>
          <PickCard
            movie={pick}
            plat={plat}
            reason={reasonFor({ movie: pick, mood, signals: profile.signals, index, moviesById, platformLabel: plat.label })}
            onWatch={() => signal(pick.id, 'chosen', { lastChosen: pick.id })}
            onSkip={() => decide('skipped')}
            onVerdict={decide}
          />
          {ranked.length > 1 && (
            <AltRow items={ranked.filter((r) => r !== top).map((r) => ({ movie: r.movie, plat: platformFor(r.movie, profile.apps) }))} onPick={setPinned} />
          )}
        </>
      ) : (
        <section className="empty">
          {includeOtherApps ? <p>Nothing fits this mood yet. Try moving the sliders.</p> : (
            <>
              <p>Nothing on your apps fits this mood yet.</p>
              <button className="btn" onClick={() => setIncludeOtherApps(true)}>Include other apps</button>
            </>
          )}
        </section>
      )}
    </>
  );
}
