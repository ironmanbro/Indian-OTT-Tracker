import { SIGNAL, HALF_LIFE_DAYS } from './config.js';

const DAY = 86400000;

export function tasteVector(signals, index, now) {
  const rated = new Set(signals.filter((s) => s.kind === 'liked' || s.kind === 'disliked').map((s) => s.id));
  const out = new Map();
  for (const s of signals) {
    if (s.kind === 'chosen' && rated.has(s.id)) continue; // a later rating replaces the choice
    const v = index.vec.get(s.id);
    if (!v) continue;
    const w = SIGNAL[s.kind] * 0.5 ** ((now - s.at) / DAY / HALF_LIFE_DAYS);
    for (const [k, x] of v) out.set(k, (out.get(k) || 0) + w * x);
  }
  return out;
}
