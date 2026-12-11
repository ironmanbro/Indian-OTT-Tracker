// TMDB poster from poster_path; the title in the display face shows when there is no path or the image fails.
import { useEffect, useState } from 'react';

export function Poster({ movie, size = 'w342', eager = false }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [movie.poster_path]);
  if (!movie.poster_path || failed) {
    return <div className="poster-fallback" role="img" aria-label={`Poster for ${movie.title}`}><span>{movie.title}</span></div>;
  }
  return (
    <img
      src={`https://image.tmdb.org/t/p/${size}${movie.poster_path}`}
      alt={`Poster for ${movie.title}`}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export default Poster;
