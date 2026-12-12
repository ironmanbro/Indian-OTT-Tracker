import { useMemo } from 'react';

const FRIENDLY = ['Comedy', 'Romance', 'Drama', 'Thriller', 'Action', 'Adventure', 'Science Fiction', 'Crime', 'Mystery', 'Horror', 'Family', 'Animation', 'Fantasy'];
const ROMCOM = ['Romance', 'Comedy'];
const without = (xs, g) => xs.filter((x) => x !== g);

// The friendly genres present in the catalogue, most common first, at most 12.
export function topGenres(movies) {
  const n = new Map();
  for (const m of movies) for (const g of m.genres || []) if (FRIENDLY.includes(g)) n.set(g, (n.get(g) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([g]) => g);
}

const INDIAN = ['hi', 'ta', 'te', 'ml', 'kn', 'bn', 'mr'];
const names = new Intl.DisplayNames(['en'], { type: 'language' });

// filters: { include, exclude, all, lang, short }. A genre chip cycles off → wanted → left out; "Rom com" needs both genres.
export default function GenreFilter({ movies, filters, onChange }) {
  const genres = useMemo(() => topGenres(movies), [movies]);
  const langs = useMemo(() => {
    const present = new Set(movies.map((m) => m.language));
    return [...INDIAN, 'en', 'ko', 'ja'].filter((l) => present.has(l));
  }, [movies]);
  const { include, exclude, all, lang = '', short = false } = filters;
  const romcom = all && include.length === 2 && ROMCOM.every((g) => include.includes(g));
  const set = (patch) => onChange({ ...filters, ...patch });
  const state = (g) => (exclude.includes(g) ? 'out' : !romcom && include.includes(g) ? 'in' : 'off');
  const cycle = (g) => set({
    in: { include: without(include, g), exclude: [...exclude, g], all: false },
    out: { exclude: without(exclude, g) },
    off: { include: [...without(include, g), g], all: false },
  }[state(g)]);
  const toggleRomcom = () => set(romcom
    ? { include: [], all: false }
    : { include: ROMCOM, exclude: exclude.filter((g) => !ROMCOM.includes(g)), all: true });
  const active = (romcom ? 1 : include.length) + exclude.length + (lang ? 1 : 0) + (short ? 1 : 0);

  return (
    <details className="genres">
      <summary className="btn">Filters{active > 0 && ` (${active})`}</summary>
      <div className="chips">
        <label className="chips-label" htmlFor="f-lang">Language</label>
        <select id="f-lang" className="chip" value={lang} onChange={(e) => set({ lang: e.target.value })}>
          <option value="">Any</option>
          {langs.map((l) => <option key={l} value={l}>{names.of(l)}</option>)}
        </select>
        <button className="chip" aria-pressed={short} onClick={() => set({ short: !short })}>Under 2 hours</button>
      </div>
      <div className="chips" role="group" aria-labelledby="g-in">
        <span className="chips-label" id="g-in">Tap to want, twice to leave out</span>
        <button className="chip" aria-pressed={romcom} onClick={toggleRomcom}>Rom com</button>
        {genres.map((g) => (
          <button key={g} className="chip" data-state={state(g)} aria-pressed={state(g) === 'in' ? true : state(g) === 'out' ? 'mixed' : false}
            aria-label={state(g) === 'out' ? `${g}, left out` : g} onClick={() => cycle(g)}>{g}</button>
        ))}
      </div>
    </details>
  );
}
