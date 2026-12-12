import { describe, it, expect } from 'vitest';
import { loadProfile, saveProfile, addSignal, removeSignal, markShown, startMood } from './profile.js';
import { buildIndex } from '../engine/features.js';
import { scoreAll } from '../engine/score.js';

const DAY = 86400000;
const now = 1000 * DAY;
const fake = (init) => {
  const m = new Map(init ? [['cineterminal:v2', init]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

describe('load/save', () => {
  it('defaults on missing, corrupt JSON and v1', () => {
    const d = loadProfile(fake());
    expect(d).toMatchObject({ v: 2, signals: [], shown: {}, mood: { load: 0.5, intensity: 0.5 }, lastVisit: null, onboarded: false });
    expect(loadProfile(fake('{nope'))).toEqual(d);
    expect(loadProfile(fake(JSON.stringify({ v: 1, signals: [1] })))).toEqual(d);
  });
  it('round-trips', () => {
    const s = fake();
    const p = addSignal(loadProfile(s), 'a', 'loved', now);
    saveProfile(p, s);
    expect(loadProfile(s)).toEqual(p);
  });
});

describe('robustness', () => {
  it('survives setItem throwing and a throwing storage getter', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('quota'); } };
    expect(() => saveProfile(loadProfile(fake()), bad)).not.toThrow();
    expect(loadProfile(bad)).toEqual(loadProfile(fake()));
    // global localStorage missing under node: default path must not throw
    expect(loadProfile().v).toBe(2);
    expect(() => saveProfile(loadProfile())).not.toThrow();
  });
  it.each([
    { signals: null }, { shown: 5 }, { mood: {} }, { mood: { load: 2, intensity: 0.5 } }, { apps: 'x' }, { shown: [] },
  ])('rejects malformed v2 %j', (bad) => {
    const good = loadProfile(fake());
    expect(loadProfile(fake(JSON.stringify({ ...good, ...bad })))).toEqual(good);
  });
});

describe('filters', () => {
  it('defaults empty, migrates old v2 profiles and resets a bad value', () => {
    const empty = { include: [], exclude: [], all: false, lang: '', short: false };
    expect(loadProfile(fake()).filters).toEqual(empty);
    const { filters, ...old } = loadProfile(fake());
    const migrated = loadProfile(fake(JSON.stringify({ ...old, signals: [{ id: 'a', kind: 'loved', at: 1 }] })));
    expect(migrated.filters).toEqual(empty);
    expect(migrated.signals).toHaveLength(1);
    for (const bad of [5, { include: 'x', exclude: [] }, { include: [1], exclude: [] }, []]) {
      expect(loadProfile(fake(JSON.stringify({ ...old, filters: bad }))).filters).toEqual(empty);
    }
  });
  it('round-trips filters', () => {
    const s = fake();
    const p = { ...loadProfile(s), filters: { include: ['Romance', 'Comedy'], exclude: ['Animation'], all: true, lang: 'hi', short: true } };
    saveProfile(p, s);
    expect(loadProfile(s).filters).toEqual(p.filters);
  });
});

describe('signals', () => {
  it('is pure and keeps one verdict per film, keeping skips/chosen', () => {
    const p0 = loadProfile(fake());
    let p = addSignal(p0, 'a', 'skipped', now);
    p = addSignal(p, 'a', 'chosen', now);
    p = addSignal(p, 'a', 'liked', now);
    p = addSignal(p, 'a', 'loved', now + 1);
    expect(p0.signals).toEqual([]);
    expect(p.signals.map((s) => s.kind)).toEqual(['skipped', 'chosen', 'loved']);
  });
  it('removeSignal makes the film eligible again', () => {
    const movies = [{ id: 'a', title: 'a', genres: ['Drama'], themes: [], director: null, cast: [], language: 'Hindi', platforms: { flatrate: ['Netflix'], free: [] }, imdb_rating: 7, imdb_votes: 1000, load: 0.5, intensity: 0.5 }];
    const run = (p) => scoreAll({ movies, index: buildIndex(movies), signals: p.signals, mood: p.mood, apps: ['Netflix'], includeOtherApps: false, now });
    const p = addSignal(loadProfile(fake()), 'a', 'loved', now);
    expect(run(p)).toHaveLength(0);
    expect(run(removeSignal(p, 'a'))).toHaveLength(1);
  });
  it('markShown counts', () => {
    const p = markShown(markShown(loadProfile(fake()), 'a'), 'a');
    expect(p.shown).toEqual({ a: 2 });
  });
});

describe('startMood', () => {
  const base = { ...loadProfile(fake()), mood: { load: 0.2, intensity: 0.3 } };
  it('nudges intensity after 15 days, not 13', () => {
    expect(startMood({ ...base, lastVisit: now - 15 * DAY }, now)).toEqual({ load: 0.2, intensity: 0.8 });
    expect(startMood({ ...base, lastVisit: now - 13 * DAY }, now)).toEqual({ load: 0.2, intensity: 0.3 });
    expect(startMood(base, now)).toEqual(base.mood);
  });
});
