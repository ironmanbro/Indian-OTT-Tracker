import { useState, useCallback } from 'react';
import { LONG_GAP_DAYS } from '../engine/config.js';

const KEY = 'cineterminal:v2';
const DAY = 86400000;
const VERDICT = new Set(['loved', 'liked', 'disliked']);

const fresh = () => ({
  v: 2, apps: [], signals: [], shown: {}, mood: { load: 0.5, intensity: 0.5 },
  lastVisit: null, lastChosen: null, onboarded: false, filters: noFilters(), saved: [],
});
export const noFilters = () => ({ include: [], exclude: [], all: false, lang: '', short: false });

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const unit = (x) => typeof x === 'number' && x >= 0 && x <= 1;
const strs = (x) => Array.isArray(x) && x.every((s) => typeof s === 'string');
// Older v2 profiles have no filters; a bad filters value resets only the filters, not the whole profile.
const filtersOf = (f) => (isObj(f) && strs(f.include) && strs(f.exclude) ? { include: f.include, exclude: f.exclude, all: f.all === true, lang: typeof f.lang === 'string' ? f.lang : '', short: f.short === true } : noFilters());

export function loadProfile(storage) {
  try {
    const p = JSON.parse((storage ?? localStorage).getItem(KEY));
    const ok = p && p.v === 2 && Array.isArray(p.signals) && Array.isArray(p.apps) && isObj(p.shown) && isObj(p.mood) && unit(p.mood.load) && unit(p.mood.intensity);
    return ok ? { ...fresh(), ...p, filters: filtersOf(p.filters), saved: strs(p.saved) ? p.saved : [] } : fresh();
  } catch {
    return fresh();
  }
}

export function saveProfile(p, storage) {
  try {
    (storage ?? localStorage).setItem(KEY, JSON.stringify(p));
  } catch {
    // quota / private mode: keep working in memory
  }
}

export function addSignal(p, id, kind, now) {
  const keep = VERDICT.has(kind) ? p.signals.filter((s) => s.id !== id || !VERDICT.has(s.kind)) : p.signals;
  return { ...p, signals: [...keep, { id, kind, at: now }] };
}

export const removeSignal = (p, id) => ({ ...p, signals: p.signals.filter((s) => s.id !== id) });

export const toggleSaved = (p, id) => ({ ...p, saved: p.saved?.includes(id) ? p.saved.filter((x) => x !== id) : [...(p.saved || []), id] });

export const markShown = (p, id) => ({ ...p, shown: { ...p.shown, [id]: (p.shown[id] || 0) + 1 } });

export function startMood(p, now) {
  const gap = p.lastVisit != null && now - p.lastVisit > LONG_GAP_DAYS * DAY;
  return gap ? { ...p.mood, intensity: Math.max(p.mood.intensity, 0.8) } : p.mood;
}

export function useProfile() {
  const [profile, setProfile] = useState(() => loadProfile());
  const update = useCallback((fn) => {
    setProfile((prev) => {
      const next = fn(prev);
      saveProfile(next);
      return next;
    });
  }, []);
  return [profile, update];
}
