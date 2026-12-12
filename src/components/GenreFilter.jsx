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

// filters: { include, exclude, all }. A genre sits in one group at most; "Rom com" needs both genres.
export default function GenreFilter({ movies, filters, onChange }) {
  const genres = useMemo(() => topGenres(movies), [movies]);
  const { include, exclude, all } = filters;
  const romcom = all && include.length === 2 && ROMCOM.every((g) => include.includes(g));
  const toggleIn = (g) => onChange({
    include: include.includes(g) ? without(include, g) : [...include, g], exclude: without(exclude, g), all: false,
  });
  const toggleOut = (g) => onChange({
    include: without(include, g), exclude: exclude.includes(g) ? without(exclude, g) : [...exclude, g], all: all && !ROMCOM.includes(g),
  });
  const toggleRomcom = () => onChange(romcom
    ? { include: [], exclude, all: false }
    : { include: ROMCOM, exclude: exclude.filter((g) => !ROMCOM.includes(g)), all: true });

  return (
    <section className="genres" aria-label="Genres">
      <div className="chips" role="group" aria-labelledby="g-in">
        <span className="chips-label" id="g-in">In the mood for</span>
        <button className="chip" aria-pressed={romcom} onClick={toggleRomcom}>Rom com</button>
        {genres.map((g) => <button key={g} className="chip" aria-pressed={!romcom && include.includes(g)} onClick={() => toggleIn(g)}>{g}</button>)}
      </div>
      <div className="chips" role="group" aria-labelledby="g-out">
        <span className="chips-label" id="g-out">Leave out</span>
        {genres.map((g) => <button key={g} className="chip" aria-label={`Leave out ${g}`} aria-pressed={exclude.includes(g)} onClick={() => toggleOut(g)}>{g}</button>)}
      </div>
    </section>
  );
}
