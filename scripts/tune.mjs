// Offline tuning check: do held-out loved films outrank liked ones? Pass if mean share >= 0.6.
import { readFileSync } from 'node:fs';
import { buildIndex } from '../src/engine/features.js';
import { scoreAll } from '../src/engine/score.js';
import { norm } from '../src/state/normalize.js';

const read = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const key = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const byKey = new Map();
for (const m of [...read('public/india_movies.json').movies, ...read('src/data/india_movies_mock.json')]) {
  const k = key(m.title) + '|' + m.year;
  if (!byKey.has(k)) byKey.set(k, norm({ ...m, id: k })); // live and mock ids can collide, so key by title|year
}
const movies = [...byKey.values()];
const index = buildIndex(movies);

const rated = [], unmatched = [];
for (const r of read('data/owner_ratings.json').ratings) {
  if (r.rating !== 'love' && r.rating !== 'like') continue; // unseen films are not part of the check
  const m = movies.find((x) => key(x.title) === key(r.title) && Math.abs(x.year - r.year) <= 1);
  if (m) rated.push({ id: m.id, kind: r.rating === 'love' ? 'loved' : 'liked' });
  else unmatched.push(`${r.title} (${r.year})`);
}
console.log(`Catalogue: ${movies.length} films. Matched ${rated.length} rated films; unmatched: ${unmatched.join(', ') || 'none'}`);

const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (xs, rnd) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);

const now = Date.now();
const shares = [];
for (const seed of [1, 2, 3]) {
  const s = shuffle(rated, mulberry32(seed));
  const cut = Math.round((s.length * 2) / 3);
  const train = s.slice(0, cut), test = s.slice(cut);
  // Signals only from train, so held-out films are not excluded from scoring.
  const ranked = scoreAll({ movies, index, signals: train.map((r) => ({ ...r, at: now })), mood: { load: 0.5, intensity: 0.5 }, apps: [], includeOtherApps: true, now });
  const rank = new Map(ranked.map((r, i) => [r.movie.id, i + 1]));
  const loved = test.filter((r) => r.kind === 'loved').map((r) => rank.get(r.id));
  const liked = test.filter((r) => r.kind === 'liked').map((r) => rank.get(r.id));
  let wins = 0, pairs = 0;
  for (const a of loved) for (const b of liked) { pairs++; if (a < b) wins++; }
  const share = pairs ? wins / pairs : NaN;
  if (pairs) shares.push(share);
  console.log(`Split seed ${seed}: train ${train.length}, held out ${loved.length} loved / ${liked.length} liked; mean rank loved ${mean(loved).toFixed(1)} vs liked ${mean(liked).toFixed(1)} (of ${ranked.length}); share ${share.toFixed(3)} (${wins}/${pairs} pairs)`);
}
const m = mean(shares);
console.log(`Mean share: ${m.toFixed(3)} (threshold 0.6) -> ${m >= 0.6 ? 'PASS' : 'FAIL'}`);
