import { cosine } from './features.js';

const band = (x, words) => words[x < 0.34 ? 0 : x < 0.67 ? 1 : 2];

export function reasonFor({ movie, mood, signals, index, moviesById, platformLabel }) {
  const head = band(mood.load, ['tired', 'okay', 'sharp']);
  const feel = band(mood.intensity, ['calm', 'in between', 'thrilled']);
  const genres = (movie.genres || []).slice(0, 2).map((g) => g.toLowerCase()).join(' and ');
  const v = index.vec.get(movie.id) || new Map();
  const loved = [...new Set(signals.filter((s) => s.kind === 'loved' && s.id !== movie.id).map((s) => s.id))]
    .filter((id) => moviesById.get(id))
    .map((id) => ({ title: moviesById.get(id).title, c: cosine(v, index.vec.get(id) || new Map()) }))
    .sort((a, b) => b.c - a.c)
    .slice(0, 2)
    .map((x) => x.title);
  if (loved.length) return `Because you loved ${loved.join(' and ')}, and you’re ${head} and want ${feel}: ${genres}.${platformLabel ? ` ${platformLabel}.` : ''}`;
  const rating = movie.imdb_rating != null ? `, rated ${movie.imdb_rating} on IMDb` : '';
  return `You’re ${head} and want ${feel}: ${genres}${rating}.`;
}
