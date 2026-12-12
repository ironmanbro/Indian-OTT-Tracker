export const trailerUrl = (m) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${m.title} ${m.year ?? ''} trailer`);
