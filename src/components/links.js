export const trailerUrl = (m) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${m.title} ${m.year ?? ''} trailer`);

export const lengthOf = (m) => {
  if (m.seasons) return `${m.seasons} season${m.seasons > 1 ? 's' : ''}${m.runtime > 0 ? `, ${m.runtime} min episodes` : ''}`;
  return m.runtime > 0 ? `${Math.floor(m.runtime / 60)}h ${String(m.runtime % 60).padStart(2, '0')}m` : '';
};
