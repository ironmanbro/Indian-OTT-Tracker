import { FEATURE_WEIGHTS as W } from './config.js';

// Whole-string tokens: "Kiran Rao" and "Rajkumar Rao" never collide.
function tokens(m) {
  const t = [];
  for (const g of m.genres || []) t.push(['g:' + g, W.genre]);
  for (const x of m.themes || []) t.push(['t:' + x, W.theme]);
  if (m.director) t.push(['d:' + m.director, W.director]);
  for (const c of m.cast || []) t.push(['c:' + c, W.cast]);
  if (m.language) t.push(['l:' + m.language, W.language]);
  return t;
}

export function buildIndex(movies) {
  const toks = new Map(movies.map((m) => [m.id, tokens(m)]));
  const df = new Map();
  for (const ts of toks.values()) for (const k of new Set(ts.map(([k]) => k))) df.set(k, (df.get(k) || 0) + 1);
  const idf = new Map([...df].map(([k, n]) => [k, Math.log(movies.length / n) + 1]));
  const vec = new Map();
  for (const [id, ts] of toks) {
    const v = new Map();
    for (const [k, w] of ts) v.set(k, w * idf.get(k));
    vec.set(id, v);
  }
  return { vec, idf };
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const [k, x] of a) { na += x * x; const y = b.get(k); if (y) dot += x * y; }
  for (const y of b.values()) nb += y * y;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
