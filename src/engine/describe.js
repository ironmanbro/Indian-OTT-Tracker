import { SIGNAL } from './config.js';

export const EMPTY = 'Rate a few films and your taste shows up here.';
const VERDICT = ['loved', 'liked', 'disliked'];
const PHRASE = {
  Comedy: 'light comedies', Thriller: 'twisty thrillers', Drama: 'character dramas',
  'Science Fiction': 'big, clever science fiction', Romance: 'love stories', Action: 'big action',
  Family: 'warm family films', Crime: 'crime stories', Horror: 'horror', Animation: 'animated films',
  Adventure: 'adventures', Mystery: 'mysteries', Fantasy: 'fantasy', History: 'history',
  War: 'war films', Music: 'music films',
};
const phrase = (g) => PHRASE[g] || g.toLowerCase();

const ranked = (totals) => [...totals].sort((a, b) => b[1] - a[1]);

export function describeTaste(signals, moviesById) {
  const genres = new Map();
  const themes = new Map();
  for (const s of signals) {
    const m = VERDICT.includes(s.kind) && moviesById.get(s.id);
    if (!m) continue;
    const w = SIGNAL[s.kind];
    for (const g of m.genres || []) genres.set(g, (genres.get(g) || 0) + w);
    for (const t of m.themes || []) themes.set(t, (themes.get(t) || 0) + w);
  }
  const out = [];
  const top = ranked(genres).filter(([, n]) => n > 0).slice(0, 2);
  if (top.length) out.push(`You ${top[0][1] >= 2 ? 'love' : 'like'} ${top.map(([g]) => phrase(g)).join(' and ')}.`);
  const theme = ranked(themes).find(([, n]) => n > 0);
  if (theme) out.push(`Stories about ${theme[0].toLowerCase()} keep coming up.`);
  const worst = ranked(genres).at(-1);
  if (worst && worst[1] < 0) out.push(`You skip ${phrase(worst[0])}.`);
  return out.length ? out : [EMPTY];
}
