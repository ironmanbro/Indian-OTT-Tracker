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

// filters: { include, exclude, all, lang, short }. A chip toggles "wanted"; hidden genres (exclude) are set on Your taste. "Rom com" needs both genres.
export default function GenreFilter({ movies, filters, onChange }) {
  const genres = useMemo(() => topGenres(movies), [movies]);
  const langs = useMemo(() => {
    const present = new Set(movies.map((m) => m.language));
    return [...INDIAN, 'en', 'ko', 'ja'].filter((l) => present.has(l));
  }, [movies]);
  const { include, exclude, all, lang = '', short = false } = filters;
  const romcom = all && include.length === 2 && ROMCOM.every((g) => include.includes(g));
  const set = (patch) => onChange({ ...filters, ...patch });
  const shown = genres.filter((g) => !exclude.includes(g));
  const wanted = (g) => !romcom && include.includes(g);
  const toggle = (g) => set({ include: wanted(g) ? without(include, g) : [...without(include, g), g], all: false });
  const toggleRomcom = () => set(romcom ? { include: [], all: false } : { include: ROMCOM, all: true });
  const active = (romcom ? 1 : include.length) + (lang ? 1 : 0) + (short ? 1 : 0);

  return (
    <>
      <details className="genres">
        <summary className="btn">Filters{active > 0 && ` (${active})`}</summary>
        <div className="chips">
          <label className="chips-label" htmlFor="f-lang">Language</label>
          <select id="f-lang" className="chip" value={lang} onChange={(e) => set({ lang: e.target.value })}>
            <option value="">Any</option>
            {langs.map((l) => <option key={l} value={l}>{names.of(l)}</option>)}
          </select>
          <button className="chip" aria-pressed={short} onClick={() => set({ short: !short })}>{movies.some((m) => m.seasons) ? 'One season' : 'Under 2 hours'}</button>
        </div>
        <div className="chips" role="group" aria-labelledby="g-in">
          <span className="chips-label" id="g-in">In the mood for</span>
          {!ROMCOM.some((g) => exclude.includes(g)) && <button className="chip" aria-pressed={romcom} onClick={toggleRomcom}>Rom com</button>}
          {shown.map((g) => <button key={g} className="chip" aria-pressed={wanted(g)} onClick={() => toggle(g)}>{g}</button>)}
        </div>
        {exclude.length === 0 && <p className="hiding"><a href="#/taste">Hide a genre for good</a></p>}
      </details>
      {exclude.length > 0 && <p className="hiding">Hiding {exclude.join(', ')}. <a href="#/taste">Change</a></p>}
    </>
  );
}
