import { describe, it, expect } from 'vitest';
import { buildIndex } from './features.js';
import { reasonFor } from './reason.js';

const mk = (id, o = {}) => ({ id, title: 'T' + id, genres: ['Drama', 'Thriller', 'Crime'], themes: [], cast: [], language: 'Hindi', imdb_rating: 7.8, ...o });

describe('reasonFor', () => {
  const movies = [mk('a'), mk('b', { genres: ['Comedy'] }), mk('x')];
  const index = buildIndex(movies);
  const moviesById = new Map(movies.map((m) => [m.id, m]));

  it('names the loved film and platform, no ! or ·', () => {
    const s = reasonFor({ movie: movies[2], mood: { load: 0.1, intensity: 0.9 }, signals: [{ id: 'a', kind: 'loved', at: 0 }], index, moviesById, platform: 'Netflix' });
    expect(s).toBe("Because you loved Ta, and you're tired and want thrilled: drama and thriller. On your Netflix.");
    expect(s).not.toMatch(/[!·]/);
  });

  it('uses the no-loved template with the rating', () => {
    const s = reasonFor({ movie: movies[2], mood: { load: 0.5, intensity: 0.2 }, signals: [], index, moviesById, platform: 'Netflix' });
    expect(s).toBe("You're okay and want calm: drama and thriller, rated 7.8 on IMDb.");
  });
});
