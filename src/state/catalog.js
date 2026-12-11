import mock from '../data/india_movies_mock.json';

const num = (v) => (Number.isFinite(v) ? v : 0.5);
const norm = (m) => ({
  ...m,
  genres: m.genres ?? [],
  themes: m.themes ?? [],
  cast: m.cast ?? [],
  platforms: m.platforms ?? { flatrate: [], free: [] },
  load: num(m.load),
  intensity: num(m.intensity),
});
const fallback = () => ({ movies: mock.map(norm), source: 'fallback' });

export async function loadCatalog(fetchFn = fetch) {
  try {
    const r = await fetchFn('/india_movies.json');
    if (!r.ok) return fallback();
    const list = (await r.json())?.movies;
    if (!Array.isArray(list) || list.length === 0) return fallback();
    return { movies: list.map(norm), source: 'live' };
  } catch {
    return fallback();
  }
}
