import { describe, it, expect } from 'vitest';
import { describeTaste, EMPTY } from './describe.js';

const byId = new Map([
  ['a', { id: 'a', genres: ['Comedy'], themes: ['Friendship'] }],
  ['b', { id: 'b', genres: ['Comedy', 'Drama'], themes: [] }],
  ['c', { id: 'c', genres: ['Horror'], themes: [] }],
]);

describe('describeTaste', () => {
  it('returns the empty-state sentence with no ratings', () => {
    expect(describeTaste([], byId)).toEqual([EMPTY]);
    expect(EMPTY).toBe('Rate a few films and your taste shows up here.');
  });

  it('mentions comedy’s phrase for loved comedies, plus theme and skip', () => {
    const out = describeTaste([
      { id: 'a', kind: 'loved' }, { id: 'b', kind: 'loved' }, { id: 'c', kind: 'disliked' }, { id: 'c', kind: 'skipped' },
    ], byId);
    expect(out[0]).toBe('You love light comedies and character dramas.');
    expect(out[1]).toBe('Stories about friendship keep coming up.');
    expect(out[2]).toBe('You skip horror.');
  });

  it('says like below a total of 2 and ignores unknown films', () => {
    expect(describeTaste([{ id: 'b', kind: 'liked' }, { id: 'zz', kind: 'loved' }], byId)[0]).toBe('You like light comedies and character dramas.');
  });
});
