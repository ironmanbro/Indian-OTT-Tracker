// Real-use check: run Tonight's ranking over the live catalogue for many moods and filters, then test the feedback loop.
// Usage: node scripts/simulate.mjs
import { readFileSync } from 'node:fs';
import { buildIndex, cosine } from '../src/engine/features.js';
import { scoreAll, mmrPick, browse } from '../src/engine/score.js';
import { MMR_LAMBDA, GRID_POOL } from '../src/engine/config.js';
import { addSignal } from '../src/state/profile.js';
import { norm } from '../src/state/normalize.js';

const read = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const key = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const byKey = new Map();
for (const m of [...read('public/india_movies.json').movies, ...read('src/data/india_movies_mock.json')]) {
  const k = key(m.title) + '|' + m.year;
  if (!byKey.has(k)) byKey.set(k, norm({ ...m, id: k })); // live and mock ids can collide
}
const movies = [...byKey.values()];
const index = buildIndex(movies);
const now = Date.now();

const loves = read('data/owner_ratings.json').ratings.filter((r) => r.rating === 'love')
  .map((r) => movies.find((x) => key(x.title) === key(r.title) && Math.abs(x.year - r.year) <= 1)).filter(Boolean).slice(0, 3);
let profile = { signals: loves.map((m) => ({ id: m.id, kind: 'loved', at: now })), shown: {} };
console.log(`Catalogue ${movies.length} films; profile loves: ${loves.map((m) => m.title).join(', ')}`);

const pct = (n, d) => `${Math.round((100 * n) / (d || 1))}%`;
const anim = (list) => list.filter((r) => r.movie.genres.includes('Animation')).length;
const mix = (list) => {
  const c = new Map();
  for (const r of list) for (const g of r.movie.genres) c.set(g, (c.get(g) || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, n]) => `${g} ${pct(n, list.length)}`).join(', ');
};
const score = (mood, filters, signals = profile.signals) =>
  scoreAll({ movies, index, signals, mood, apps: [], includeOtherApps: true, now, shown: profile.shown, filters });

const all = movies.filter((m) => m.genres.includes('Animation'));
const avg = (xs, f) => (xs.reduce((s, x) => s + f(x), 0) / xs.length).toFixed(2);
console.log(`Animation: ${all.length} films (${pct(all.length, movies.length)}); mean load ${avg(all, (m) => m.load)} / intensity ${avg(all, (m) => m.intensity)} vs catalogue ${avg(movies, (m) => m.load)} / ${avg(movies, (m) => m.intensity)}`);

const L = { tired: 0.1, okay: 0.5, sharp: 0.9 }, I = { calm: 0.1, 'in between': 0.5, thrilled: 0.9 };
const RC = { include: ['Romance', 'Comedy'], exclude: [], all: true };
const NOANIM = { include: [], exclude: ['Animation'] };
const cases = [];
for (const l of Object.keys(L)) for (const i of Object.keys(I)) cases.push([l, i, null]);
cases.push(['tired', 'calm', RC], ['okay', 'in between', RC], ['sharp', 'thrilled', RC],
  ['tired', 'calm', NOANIM], ['okay', 'calm', NOANIM], ['sharp', 'thrilled', NOANIM], ['tired', 'in between', NOANIM]);

console.log('\n## Moods and filters (grid = pick + 24, top 12 shown)');
for (const [l, i, f] of cases) {
  const mood = { load: L[l], intensity: I[i] };
  const scored = score(mood, f);
  const grid = browse(scored, index, f);
  const plain = mmrPick(scored.slice(0, GRID_POOL), index, grid.length, MMR_LAMBDA); // no genre cap, for comparison
  const label = f === RC ? ' + rom com' : f === NOANIM ? ' + leave out Animation' : '';
  console.log(`\n${l} / ${i}${label}: ${scored.length} eligible`);
  if (!grid.length) { console.log('  (nothing fits)'); continue; }
  console.log(`  pick: ${grid[0].movie.title} (${grid[0].movie.genres.join(', ')})`);
  console.log(`  top 12: ${grid.slice(0, 12).map((r) => r.movie.title).join('; ')}`);
  console.log(`  genre mix: ${mix(grid)}`);
  console.log(`  animation: ${pct(anim(grid), grid.length)} of grid (uncapped ${pct(anim(plain), plain.length)}, top ${GRID_POOL} by score ${pct(anim(scored.slice(0, GRID_POOL)), Math.min(GRID_POOL, scored.length))})`);
}

// Where does the animation pull at calm come from? Same ranking with mood only (no taste) vs taste only.
console.log('\n## Cause check at tired / calm, share of Animation in top 60');
const calm = { load: 0.1, intensity: 0.1 };
const byPart = (part) => score(calm, null).sort((a, b) => b.parts[part] - a.parts[part]).slice(0, 60);
console.log(`  by full score ${pct(anim(score(calm, null).slice(0, 60)), 60)}; by mood alone ${pct(anim(byPart('mood')), 60)}; by taste alone ${pct(anim(byPart('taste')), 60)}; by quality alone ${pct(anim(byPart('quality')), 60)}`);

console.log('\n## Feedback loop at okay / in between');
const mood = { load: 0.5, intensity: 0.5 };
const before = browse(score(mood, null), index);
const liked = before[0].movie, disliked = before[1].movie;
const sim = (list, m) => (list.reduce((s, r) => s + cosine(index.vec.get(r.movie.id), index.vec.get(m.id)), 0) / list.length).toFixed(3);
const tasteOf = (list, id) => {
  const i = list.findIndex((r) => r.movie.id === id);
  return i < 0 ? 'gone' : `${list[i].parts.taste.toFixed(3)} (rank ${i + 1})`;
};
const probeL = score(mood, null).filter((r) => r.movie.id !== liked.id && r.movie.id !== disliked.id)
  .sort((a, b) => cosine(index.vec.get(b.movie.id), index.vec.get(liked.id)) - cosine(index.vec.get(a.movie.id), index.vec.get(liked.id)))[0].movie;
const probeD = score(mood, null).filter((r) => r.movie.id !== liked.id && r.movie.id !== disliked.id && r.movie.id !== probeL.id)
  .sort((a, b) => cosine(index.vec.get(b.movie.id), index.vec.get(disliked.id)) - cosine(index.vec.get(a.movie.id), index.vec.get(disliked.id)))[0].movie;
const s0 = score(mood, null);
profile = addSignal(profile, liked.id, 'liked', now);
profile = addSignal(profile, disliked.id, 'disliked', now);
const s1 = score(mood, null);
const after = browse(s1, index);
console.log(`  liked "${liked.title}", not for me "${disliked.title}"`);
console.log(`  next pick: ${after[0].movie.title}; top 12: ${after.slice(0, 12).map((r) => r.movie.title).join('; ')}`);
console.log(`  mean similarity of grid to liked film: ${sim(before.slice(2), liked)} -> ${sim(after, liked)}`);
console.log(`  mean similarity of grid to disliked film: ${sim(before.slice(2), disliked)} -> ${sim(after, disliked)} (grid-level, weak: mood dominates the grid and live data has no cast yet)`);
console.log(`  taste score of "${probeL.title}" (nearest to liked): ${tasteOf(s0, probeL.id)} -> ${tasteOf(s1, probeL.id)} (expect up)`);
console.log(`  taste score of "${probeD.title}" (nearest to disliked): ${tasteOf(s0, probeD.id)} -> ${tasteOf(s1, probeD.id)} (expect down)`);
console.log(`  rated films leave the list: ${!s1.some((r) => r.movie.id === liked.id || r.movie.id === disliked.id)}`);
