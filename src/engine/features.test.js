import { describe, it, expect } from 'vitest';
import { buildIndex, cosine } from './features.js';

const m = (id, o = {}) => ({ id, genres: ['Drama'], themes: [], director: null, cast: [], language: 'Hindi', ...o });

describe('buildIndex', () => {
  it('keeps similar director names as distinct tokens', () => {
    const { vec } = buildIndex([m('1', { director: 'Kiran Rao' }), m('2', { director: 'Rajkumar Rao' })]);
    expect(vec.get('1').has('d:Kiran Rao')).toBe(true);
    expect(vec.get('1').has('d:Rajkumar Rao')).toBe(false);
    expect(vec.get('2').has('d:Rajkumar Rao')).toBe(true);
  });

  it('gives idf 1 to a token present in every film', () => {
    const { idf } = buildIndex([m('1'), m('2', { genres: ['Drama', 'Comedy'] })]);
    expect(idf.get('g:Drama')).toBe(1);
    expect(idf.get('g:Comedy')).toBeGreaterThan(1);
  });

  it('still vectorises a film with no director or cast', () => {
    const { vec } = buildIndex([m('1', { cast: undefined, director: null })]);
    expect(vec.get('1').size).toBeGreaterThan(0);
  });
});

describe('cosine', () => {
  it('is 1 with itself and 0 with an empty map', () => {
    const { vec } = buildIndex([m('1', { genres: ['Drama', 'Comedy'] })]);
    const a = vec.get('1');
    expect(cosine(a, a)).toBeCloseTo(1);
    expect(cosine(a, new Map())).toBe(0);
  });
});
