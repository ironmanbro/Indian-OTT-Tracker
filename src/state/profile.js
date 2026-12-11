import { useState, useCallback } from 'react';
import { LONG_GAP_DAYS } from '../engine/config.js';

const KEY = 'cineterminal:v2';
const DAY = 86400000;
const VERDICT = new Set(['loved', 'liked', 'disliked']);

const fresh = () => ({
  v: 2, apps: [], signals: [], shown: {}, mood: { load: 0.5, intensity: 0.5 },
  lastVisit: null, lastChosen: null, onboarded: false,
});

export function loadProfile(storage = localStorage) {
  try {
    const p = JSON.parse(storage.getItem(KEY));
    return p && p.v === 2 ? { ...fresh(), ...p } : fresh();
  } catch {
    return fresh();
  }
}

export function saveProfile(p, storage = localStorage) {
  storage.setItem(KEY, JSON.stringify(p));
}

export function addSignal(p, id, kind, now) {
  const keep = VERDICT.has(kind) ? p.signals.filter((s) => s.id !== id || !VERDICT.has(s.kind)) : p.signals;
  return { ...p, signals: [...keep, { id, kind, at: now }] };
}

export const removeSignal = (p, id) => ({ ...p, signals: p.signals.filter((s) => s.id !== id) });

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
