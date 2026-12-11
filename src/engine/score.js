import { WEIGHTS, SKIP_DAYS, BAYES_M } from './config.js';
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

export function scoreAll({ movies, index, signals, mood, apps, includeOtherApps, now, shown = {} }) {
  const excluded = new Set(signals.filter((s) => SEEN.has(s.kind) || (s.kind === 'skipped' && now - s.at < SKIP_DAYS * DAY)).map((s) => s.id));
  const profile = tasteVector(signals, index, now);
  const hasTaste = [...profile.values()].some((x) => x !== 0);
  const quality = qualityMap(movies);
  const onApps = (m) => {
    const p = m.platforms || {};
    return [...(p.flatrate || []), ...(p.free || [])].some((x) => apps.includes(x)) || (apps.includes('free') && (p.free || []).length > 0);
  };
  return movies
    .filter((m) => !excluded.has(m.id) && (includeOtherApps || onApps(m)))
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

export function mmrPick(ranked, index, count, lambda) {
  const vec = (r) => index.vec.get(r.movie.id) || new Map();
  const picked = ranked.slice(0, 1);
  const rest = ranked.slice(1);
  while (picked.length < count && rest.length) {
    let best = 0, bestVal = -Infinity;
    rest.forEach((r, i) => {
      const val = lambda * r.score - (1 - lambda) * Math.max(...picked.map((p) => cosine(vec(r), vec(p))));
      if (val > bestVal) { bestVal = val; best = i; }
    });
    picked.push(rest.splice(best, 1)[0]);
  }
  return picked;
}
