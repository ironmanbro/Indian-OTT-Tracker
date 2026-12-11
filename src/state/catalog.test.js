import { describe, it, expect } from 'vitest';
import { loadCatalog } from './catalog.js';
import mock from '../data/india_movies_mock.json';

const ok = (body) => async () => ({ ok: true, status: 200, json: async () => body });
const live = { movies: [{ id: 'x', title: 'X', load: 0.2, intensity: 0.9 }] };

describe('loadCatalog', () => {
  it('404 -> fallback', async () => {
    const r = await loadCatalog(async () => ({ ok: false, status: 404, json: async () => live }));
    expect(r.source).toBe('fallback');
    expect(r.movies).toHaveLength(mock.length);
  });
  it('thrown error -> fallback', async () => {
    expect((await loadCatalog(async () => { throw new Error('net'); })).source).toBe('fallback');
  });
  it('bad JSON -> fallback', async () => {
    const r = await loadCatalog(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } }));
    expect(r.source).toBe('fallback');
  });
  it('empty movies -> fallback', async () => {
    expect((await loadCatalog(ok({ movies: [] }))).source).toBe('fallback');
  });
  it('valid -> live', async () => {
    const r = await loadCatalog(ok(live));
    expect(r.source).toBe('live');
    expect(r.movies[0]).toMatchObject({ id: 'x', load: 0.2, intensity: 0.9 });
  });
  it('normalises missing/invalid fields', async () => {
    const r = await loadCatalog(ok({ movies: [{ id: 'a', load: 'hi', intensity: NaN }, { id: 'b', load: 0.1, intensity: 0.2, genres: ['Drama'] }] }));
    expect(r.movies[0]).toMatchObject({ load: 0.5, intensity: 0.5, genres: [], themes: [], cast: [], platforms: { flatrate: [], free: [] } });
    expect(r.movies[1]).toMatchObject({ load: 0.1, intensity: 0.2, genres: ['Drama'] });
  });
  it('every mock film has numeric load/intensity in 0..1', () => {
    for (const m of mock) for (const k of ['load', 'intensity']) expect(m[k]).toBeGreaterThanOrEqual(0), expect(m[k]).toBeLessThanOrEqual(1);
  });
});
