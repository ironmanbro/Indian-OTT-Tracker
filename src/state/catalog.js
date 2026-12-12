import mock from '../data/india_movies_mock.json';

import { norm } from './normalize.js';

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

// Shows live in their own file, fetched only when needed. No sample fallback: an empty list means "not ready".
export async function loadShows(fetchFn = fetch) {
  try {
    const r = await fetchFn('/india_shows.json');
    const list = r.ok ? (await r.json())?.movies : null;
    return Array.isArray(list) ? list.map(norm) : [];
  } catch {
    return [];
  }
}
