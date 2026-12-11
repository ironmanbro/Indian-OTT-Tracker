import { describe, it, expect } from 'vitest';
import { buildIndex } from './features.js';
import { tasteVector } from './profile.js';

const DAY = 86400000;
const now = 1000 * DAY;
const index = buildIndex([
  { id: 'a', genres: ['Drama'], themes: [], cast: [], language: 'Hindi' },
  { id: 'b', genres: ['Comedy'], themes: [], cast: [], language: 'Tamil' },
]);

describe('tasteVector', () => {
  it('weighs a 180-day-old loved signal exactly half a fresh one', () => {
    const fresh = tasteVector([{ id: 'a', kind: 'loved', at: now }], index, now);
    const old = tasteVector([{ id: 'a', kind: 'loved', at: now - 180 * DAY }], index, now);
    for (const [k, v] of fresh) expect(old.get(k)).toBeCloseTo(v / 2, 12);
  });

  it('counts only liked when chosen then liked on the same id', () => {
    const both = tasteVector([{ id: 'a', kind: 'chosen', at: now - DAY }, { id: 'a', kind: 'liked', at: now }], index, now);
    const liked = tasteVector([{ id: 'a', kind: 'liked', at: now }], index, now);
    expect([...both]).toEqual([...liked]);
  });
});
