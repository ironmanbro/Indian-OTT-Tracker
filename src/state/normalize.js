const num = (v) => (Number.isFinite(v) ? v : 0.5);
export const norm = (m) => ({
  ...m,
  genres: m.genres ?? [],
  themes: m.themes ?? [],
  cast: m.cast ?? [],
  platforms: m.platforms ?? { flatrate: [], free: [] },
  load: num(m.load),
  intensity: num(m.intensity),
});
