import { WEIGHTS, SKIP_DAYS, BAYES_M, GRID_COUNT, GRID_POOL, GRID_GENRE_CAP, MMR_LAMBDA } from './config.js';
import { cosine } from './features.js';
import { tasteVector } from './profile.js';

const DAY = 86400000;
const SEEN = new Set(['loved', 'liked', 'disliked']);

function qualityMap(movies) {
  const rated = movies.filter((m) => m.imdb_rating != null);
  const C = rated.length ? rated.reduce((s, m) => s + m.imdb_rating, 0) / rated.length : 0;
  const raw = movies.map((m) => {
    const v = m.imdb_votes || 0;
    const R = m.imdb_rating != null && m.imdb_votes != null ? m.imdb_rating : C;
    return (v * R + BAYES_M * C) / (v + BAYES_M);
  });
  const lo = Math.min(...raw), hi = Math.max(...raw);
  return new Map(movies.map((m, i) => [m.id, hi > lo ? (raw[i] - lo) / (hi - lo) : 0.5]));
}

// filters: include = wanted genres (any one, or every one when `all`), exclude = genres to leave out. Empty = no filter.
export function genreMatch(m, filters) {
  const { include = [], exclude = [], all = false, lang = '', short = false } = filters || {};
  if (lang && m.language !== lang) return false;
  // "short" means under two hours for a film, one season for a show
  if (short && !(m.seasons ? m.seasons === 1 : m.runtime > 0 && m.runtime < 120)) return false;
  const g = m.genres || [];
  if (exclude.some((x) => g.includes(x))) return false;
  if (!include.length) return true;
  return all ? include.every((x) => g.includes(x)) : include.some((x) => g.includes(x));
}

export function scoreAll({ movies, index, signals, mood, apps, includeOtherApps, now, shown = {}, filters }) {
  const excluded = new Set(signals.filter((s) => SEEN.has(s.kind) || (s.kind === 'skipped' && now - s.at < SKIP_DAYS * DAY)).map((s) => s.id));
  const profile = tasteVector(signals, index, now);
  const hasTaste = [...profile.values()].some((x) => x !== 0);
  const quality = qualityMap(movies);
  const onApps = (m) => {
    const p = m.platforms || {};
    return [...(p.flatrate || []), ...(p.free || [])].some((x) => apps.includes(x)) || (apps.includes('free') && (p.free || []).length > 0);
  };
  return movies
    .filter((m) => !excluded.has(m.id) && (includeOtherApps || onApps(m)) && genreMatch(m, filters))
    .map((m) => {
      const parts = {
        taste: hasTaste ? (cosine(profile, index.vec.get(m.id) || new Map()) + 1) / 2 : 0,
        mood: 1 - Math.hypot(m.load - mood.load, m.intensity - mood.intensity) / Math.SQRT2,
        quality: quality.get(m.id),
        fresh: 1 / (1 + (shown[m.id] || 0)),
      };
      const score = Object.keys(WEIGHTS).reduce((s, k) => s + WEIGHTS[k] * parts[k], 0);
      return { movie: m, score, parts };
    })
    .sort((a, b) => b.score - a.score);
}

// cap (optional): at most `cap` picked films may share a main genre (TMDB's first-listed genre) outside `exempt`.
// Main genre, not every genre: capping Comedy and Family by membership pushed animated films in to fill the gap
// (scripts/simulate.mjs, tired / calm: 36% animation capped vs 24% uncapped). When no candidate fits, the cap is
// dropped for that slot so the list still fills.
export function mmrPick(ranked, index, count, lambda, { cap = Infinity, exempt = [] } = {}) {
  const vec = (r) => index.vec.get(r.movie.id) || new Map();
  const picked = ranked.slice(0, 1);
  const rest = ranked.slice(1);
  const used = new Map();
  const main = (r) => r.movie.genres?.[0];
  const tally = (r) => used.set(main(r), (used.get(main(r)) || 0) + 1);
  const fits = (r) => !main(r) || exempt.includes(main(r)) || (used.get(main(r)) || 0) < cap;
  picked.forEach(tally);
  while (picked.length < count && rest.length) {
    const open = rest.some(fits);
    let best = 0, bestVal = -Infinity;
    rest.forEach((r, i) => {
      if (open && !fits(r)) return;
      const val = lambda * r.score - (1 - lambda) * Math.max(...picked.map((p) => cosine(vec(r), vec(p))));
      if (val > bestVal) { bestVal = val; best = i; }
    });
    const r = rest.splice(best, 1)[0];
    tally(r);
    picked.push(r);
  }
  return picked;
}

// Pick plus the browse grid: MMR over the top GRID_POOL with a main-genre cap, so one genre (say Animation at a calm
// mood) cannot fill more than half the list. Genres the person asked for are exempt: with only "Comedy" on, every
// film is a comedy, and capping it would just empty the grid.
export function browse(scored, index, filters) {
  const count = 1 + GRID_COUNT;
  return mmrPick(scored.slice(0, GRID_POOL), index, count, MMR_LAMBDA, { cap: Math.floor(count * GRID_GENRE_CAP), exempt: filters?.include || [] });
}
