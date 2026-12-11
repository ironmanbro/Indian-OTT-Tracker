import { useEffect, useMemo, useState } from 'react';
import { addSignal } from '../state/profile.js';
import Poster from '../components/Poster.jsx';
import films from '../data/onboarding_films.json';
import '../styles/tonight.css';
import '../styles/onboarding.css';

export const APPS = [
  ['Netflix', 'Netflix'], ['Amazon Prime Video', 'Prime Video'], ['JioHotstar', 'JioHotstar'],
  ['Zee5', 'Zee5'], ['SonyLIV', 'SonyLIV'], ['free', 'Free only'],
];
const CARDS = 5;

export default function Onboarding({ catalog: { movies }, update }) {
  const [step, setStep] = useState(1);
  const [apps, setApps] = useState([]);
  const [favs, setFavs] = useState([]);
  const [query, setQuery] = useState('');
  const [card, setCard] = useState(0);

  const wall = useMemo(() => {
    const byImdb = new Map(movies.filter((m) => m.imdb_id).map((m) => [m.imdb_id, m]));
    const byTitle = new Map(movies.map((m) => [`${(m.title ?? '').toLowerCase()}|${m.year}`, m]));
    const out = films.map((f) => byImdb.get(f.imdb_id) || byTitle.get(`${(f.title ?? '').toLowerCase()}|${f.year}`)).filter(Boolean);
    return [...new Set(out)];
  }, [movies]);
  const q = query.trim().toLowerCase();
  const shown = q ? movies.filter((m) => (m.title ?? '').toLowerCase().includes(q)).slice(0, 12) : wall;
  const swipes = useMemo(
    () => movies.filter((m) => !favs.includes(m.id)).sort((a, b) => (b.imdb_votes || 0) - (a.imdb_votes || 0)).slice(0, CARDS),
    [movies, favs],
  );

  const finish = () => {
    update((p) => ({ ...p, onboarded: true }));
    window.location.hash = '#/';
  };
  const rate = (kind) => {
    if (kind) update((p) => addSignal(p, swipes[card].id, kind, Date.now()));
    if (card + 1 >= swipes.length) finish();
    else setCard(card + 1);
  };

  useEffect(() => {
    if (step !== 3) return undefined;
    const on = (e) => {
      if (e.key === 'ArrowLeft') rate('disliked');
      if (e.key === 'ArrowRight') rate('liked');
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const toggle = (list, set, x, max = Infinity) =>
    set(list.includes(x) ? list.filter((y) => y !== x) : list.length < max ? [...list, x] : list);

  if (step === 1) {
    return (
      <section className="onb">
        <p className="onb-step">Step 1 of 3</p>
        <h1>Which apps do you have?</h1>
        <div className="onb-apps">
          {APPS.map(([value, label]) => (
            <button key={value} className="btn" aria-pressed={apps.includes(value)} onClick={() => toggle(apps, setApps, value)}>{label}</button>
          ))}
        </div>
        <button className="btn primary" disabled={!apps.length} onClick={() => { update((p) => ({ ...p, apps })); setStep(2); }}>Continue</button>
      </section>
    );
  }

  if (step === 2) {
    return (
      <section className="onb">
        <p className="onb-step">Step 2 of 3</p>
        <h1>Pick 3 favourites</h1>
        <div className="onb-bar">
          <input type="search" placeholder="Search films" aria-label="Search films" value={query} onChange={(e) => setQuery(e.target.value)} />
          <span>{favs.length} of 3 chosen</span>
          <button
            className="btn primary"
            disabled={favs.length !== 3}
            onClick={() => { update((p) => favs.reduce((acc, id) => addSignal(acc, id, 'loved', Date.now()), p)); setStep(3); }}
          >Continue</button>
        </div>
        <div className="onb-wall">
          {shown.map((m) => (
            <button key={m.id} className="onb-poster" aria-pressed={favs.includes(m.id)} onClick={() => toggle(favs, setFavs, m.id, 3)}>
              <Poster movie={m} size="w185" />
            </button>
          ))}
        </div>
        {q && !shown.length && <p className="onb-step">No films match that title.</p>}
      </section>
    );
  }

  const m = swipes[card];
  if (!m) return <section className="onb"><h1>All set</h1><button className="btn primary" onClick={finish}>Finish</button></section>;
  return (
    <section className="onb">
      <p className="onb-step">Step 3 of 3, film {card + 1} of {swipes.length}</p>
      <h1>Seen this one?</h1>
      <div className="onb-card">
        <div className="lit"><Poster movie={m} eager /></div>
        <p className="onb-title">{m.title} <small>{m.year}</small></p>
        <div className="actions">
          <button className="btn" onClick={() => rate('disliked')}>Not for me</button>
          <button className="btn primary" onClick={() => rate('liked')}>Liked it</button>
          <button className="btn" onClick={() => rate(null)}>Haven’t seen</button>
          <button className="btn" onClick={finish}>Skip</button>
        </div>
      </div>
    </section>
  );
}
