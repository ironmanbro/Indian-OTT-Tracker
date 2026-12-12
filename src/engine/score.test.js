import { describe, it, expect } from 'vitest';
import { buildIndex } from './features.js';
import { scoreAll, mmrPick, browse } from './score.js';

const DAY = 86400000;
const now = 1000 * DAY;
const mk = (id, o = {}) => ({
  id, title: id, genres: ['Drama'], themes: [], director: null, cast: [], language: 'Hindi', runtime: 120, year: 2020,
  platforms: { flatrate: ['Netflix'], free: [] }, imdb_rating: 7, imdb_votes: 10000, load: 0.5, intensity: 0.5, ...o,
});
const run = (movies, o = {}) =>
  scoreAll({ movies, index: buildIndex(movies), signals: [], mood: { load: 0.5, intensity: 0.5 }, apps: ['Netflix'], includeOtherApps: false, now, ...o });
const ids = (r) => r.map((x) => x.movie.id).sort();

describe('scoreAll', () => {
  it('excludes seen films', () => {
    const movies = [mk('a'), mk('b'), mk('c')];
    const signals = [{ id: 'a', kind: 'loved', at: now }, { id: 'b', kind: 'disliked', at: now }];
    expect(ids(run(movies, { signals }))).toEqual(['c']);
  });

  it('excludes a skip 3 days ago but not 8 days ago', () => {
    const movies = [mk('a'), mk('b')];
    const signals = [{ id: 'a', kind: 'skipped', at: now - 3 * DAY }, { id: 'b', kind: 'skipped', at: now - 8 * DAY }];
    expect(ids(run(movies, { signals }))).toEqual(['b']);
  });

  it('filters by apps unless includeOtherApps', () => {
    const movies = [mk('n'), mk('z', { platforms: { flatrate: ['Zee5'], free: [] } })];
    expect(ids(run(movies))).toEqual(['n']);
    expect(ids(run(movies, { includeOtherApps: true }))).toEqual(['n', 'z']);
  });

  it('"free" in apps matches any film with a free platform', () => {
    const movies = [mk('f', { platforms: { flatrate: [], free: ['MX Player'] } }), mk('n')];
    expect(ids(run(movies, { apps: ['free'] }))).toEqual(['f']);
  });

  it('gives a missing rating the quality of the mean film', () => {
    const movies = [mk('lo', { imdb_rating: 6 }), mk('mid', { imdb_rating: 7 }), mk('hi', { imdb_rating: 8 }), mk('none', { imdb_rating: null, imdb_votes: null })];
    const q = Object.fromEntries(run(movies).map((x) => [x.movie.id, x.parts.quality]));
    expect(q.none).toBeCloseTo(q.mid, 12);
  });

  it('taste is 0 for every film with empty signals', () => {
    expect(run([mk('a'), mk('b')]).every((x) => x.parts.taste === 0)).toBe(true);
  });

  it('returns [] when all films are excluded', () => {
    expect(run([mk('a')], { signals: [{ id: 'a', kind: 'liked', at: now }] })).toEqual([]);
  });

  it('ranks the film nearer the mood first', () => {
    const r = run([mk('far', { load: 0.9, intensity: 0.9 }), mk('near', { load: 0.1, intensity: 0.1 })], { mood: { load: 0, intensity: 0 } });
    expect(r.map((x) => x.movie.id)).toEqual(['near', 'far']);
  });
});

describe('scoreAll filters', () => {
  const movies = [
    mk('rom', { genres: ['Romance'] }), mk('com', { genres: ['Comedy'] }), mk('romcom', { genres: ['Romance', 'Comedy'] }),
    mk('anim', { genres: ['Animation', 'Comedy'] }), mk('dr', { genres: ['Drama'] }),
  ];
  it('empty filters keep everything', () => {
    expect(run(movies, { filters: { include: [], exclude: [] } })).toHaveLength(5);
  });
  it('include needs at least one genre, or every genre with all', () => {
    expect(ids(run(movies, { filters: { include: ['Romance', 'Comedy'], exclude: [] } }))).toEqual(['anim', 'com', 'rom', 'romcom']);
    expect(ids(run(movies, { filters: { include: ['Romance', 'Comedy'], exclude: [], all: true } }))).toEqual(['romcom']);
  });
  it('exclude wins over include', () => {
    expect(ids(run(movies, { filters: { include: ['Comedy'], exclude: ['Animation'] } }))).toEqual(['com', 'romcom']);
  });
});

describe('browse', () => {
  it('caps one main genre at half the grid unless it was asked for', () => {
    const movies = Array.from({ length: 60 }, (_, i) => mk('m' + i, { genres: [i < 40 ? 'Animation' : i < 50 ? 'Drama' : 'Comedy'], title: 'm' + i }));
    const index = buildIndex(movies);
    const scored = movies.map((m, i) => ({ movie: m, score: 1 - i / 100 }));
    const share = (list) => list.filter((r) => r.movie.genres[0] === 'Animation').length;
    // lambda 1 = pure score order, so only the cap keeps Animation out
    expect(share(mmrPick(scored, index, 25, 1))).toBe(25);
    expect(share(mmrPick(scored, index, 25, 1, { cap: 12 }))).toBe(12);
    expect(share(mmrPick(scored, index, 25, 1, { cap: 12, exempt: ['Animation'] }))).toBe(25);
    const grid = browse(scored, index);
    expect(grid).toHaveLength(25);
    expect(share(grid)).toBeLessThanOrEqual(12);
  });
});

describe('mmrPick', () => {
  it('picks top then the different film over a near-duplicate', () => {
    const movies = [mk('a', { genres: ['Drama'], cast: ['X'] }), mk('b', { genres: ['Drama'], cast: ['X'] }), mk('c', { genres: ['Comedy'], language: 'Tamil' })];
    const index = buildIndex(movies);
    const ranked = [{ movie: movies[0], score: 0.9 }, { movie: movies[1], score: 0.89 }, { movie: movies[2], score: 0.7 }];
    expect(mmrPick(ranked, index, 2, 0.7).map((x) => x.movie.id)).toEqual(['a', 'c']);
  });
});
