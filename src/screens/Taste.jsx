import { useMemo, useRef, useState } from 'react';
import { loadProfile, removeSignal, toggleSaved, noFilters } from '../state/profile.js';
import { describeTaste } from '../engine/describe.js';
import MoodMap from '../components/MoodMap.jsx';
import { APPS } from './Onboarding.jsx';
import { platformFor } from './Tonight.jsx';
import { topGenres } from '../components/GenreFilter.jsx';
import '../styles/tonight.css';
import '../styles/taste.css';

const GROUPS = [['loved', 'Loved'], ['liked', 'Liked'], ['disliked', 'Not for me']];

export default function Taste({ catalog: { movies }, profile, update }) {
  const [confirm, setConfirm] = useState(false);
  const heading = useRef(null);
  const byId = useMemo(() => new Map(movies.map((m) => [m.id, m])), [movies]);
  const rated = profile.signals
    .filter((s) => GROUPS.some(([k]) => k === s.kind) && byId.has(s.id))
    .map((s) => ({ movie: byId.get(s.id), kind: s.kind }));

  const toggleApp = (a) => update((p) => ({ ...p, apps: p.apps.includes(a) ? p.apps.filter((x) => x !== a) : [...p.apps, a] }));
  const hidden = profile.filters?.exclude || [];
  // hiding a genre also drops it from tonight's wanted ones, so the two never contradict
  const toggleHidden = (g) => update((p) => {
    const f = { ...noFilters(), ...p.filters };
    const hide = !f.exclude.includes(g);
    return { ...p, filters: {
      ...f,
      exclude: hide ? [...f.exclude, g] : f.exclude.filter((x) => x !== g),
      include: hide ? f.include.filter((x) => x !== g) : f.include,
      all: f.all && !(hide && f.include.includes(g)),
    } };
  });
  const reset = () => {
    // A null storage read yields the default profile (onboarded false).
    update(() => loadProfile({ getItem: () => null }));
    window.location.hash = '#/';
  };

  return (
    <section className="taste">
      <h1 ref={heading} tabIndex={-1}>Your taste</h1>
      {describeTaste(profile.signals, byId).map((t) => <p key={t} className="taste-line">{t}</p>)}

      {rated.length > 0 && <MoodMap films={rated} />}

      {GROUPS.map(([kind, label]) => {
        const list = rated.filter((r) => r.kind === kind);
        if (!list.length) return null;
        return (
          <div key={kind} className="taste-group">
            <h2>{label}</h2>
            <ul>
              {list.map(({ movie: m }) => (
                <li key={m.id}>
                  <span>{m.title} <small>{m.year}</small></span>
                  <button className="btn" aria-label={`Undo ${m.title}`} onClick={() => { update((p) => removeSignal(p, m.id)); heading.current?.focus(); }}>Undo</button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {profile.saved?.some((id) => byId.has(id)) && (
        <div className="taste-group">
          <h2>Saved for later</h2>
          <ul>
            {profile.saved.filter((id) => byId.has(id)).map((id) => {
              const m = byId.get(id);
              return (
                <li key={id}>
                  <a href={platformFor(m, profile.apps).url} target="_blank" rel="noopener">{m.title} <small>{m.year}</small></a>
                  <button className="btn" aria-label={`Remove ${m.title}`} onClick={() => { update((p) => toggleSaved(p, id)); heading.current?.focus(); }}>Remove</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="taste-group">
        <h2>Never show me</h2>
        <div className="actions">
          {topGenres(movies).map((g) => (
            <button key={g} className="chip" aria-pressed={hidden.includes(g)} onClick={() => toggleHidden(g)}>{g}</button>
          ))}
        </div>
      </div>

      <div className="taste-group">
        <h2>Your apps</h2>
        <div className="actions">
          {APPS.map(([value, label]) => (
            <button key={value} className="btn" aria-pressed={profile.apps.includes(value)} onClick={() => toggleApp(value)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="taste-group">
        {confirm ? (
          <>
            <p>This clears your apps, ratings and history. Reset?</p>
            <div className="actions">
              <button className="btn primary" onClick={reset}>Yes, reset</button>
              <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </>
        ) : (
          <button className="btn" onClick={() => setConfirm(true)}>Reset everything</button>
        )}
      </div>
    </section>
  );
}
