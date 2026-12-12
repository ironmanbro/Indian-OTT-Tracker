import { useEffect, useRef, useState } from 'react';
import Poster from './Poster.jsx';
import { trailerUrl } from './links.js';

const hm = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

// Front: poster, title, year. Back: the details. Click, Enter or Space flips (the front is a button);
// hover flips too on mouse devices (CSS); Esc flips back. plat: { label } from platformFor.
export default function FlipCard({ movie, plat, flipped, onFlip, onPick, onVerdict, saved, onSave }) {
  const [asking, setAsking] = useState(false);
  const front = useRef(null);
  useEffect(() => { if (!flipped) setAsking(false); }, [flipped]);
  const close = (e) => {
    if (e.key !== 'Escape' || !flipped) return;
    onFlip(false);
    front.current?.focus();
  };
  const facts = [movie.year, movie.runtime > 0 && hm(movie.runtime)].filter(Boolean).join(', ');
  const cast = (movie.cast || []).slice(0, 4);

  return (
    <div className="flip" data-flipped={flipped || undefined} onKeyDown={close}>
      <button ref={front} className="flip-front" aria-expanded={flipped} onClick={() => onFlip(!flipped)}>
        <div className="ph"><Poster movie={movie} /></div>
        <b>{movie.title}</b>
        {movie.year && <small>{movie.year}</small>}
      </button>
      <div className="flip-back">
        <h3>{movie.title}</h3>
        {facts && <p className="meta">{facts}</p>}
        {movie.genres?.length > 0 && <p className="meta">{movie.genres.join(', ')}</p>}
        {movie.director && <p>Directed by {movie.director}</p>}
        {cast.length > 0 && <p>With {cast.join(', ')}</p>}
        {movie.overview && <p className="overview">{movie.overview}</p>}
        {plat.label && <p className="on">{plat.label}</p>}
        <p><a href={trailerUrl(movie)} target="_blank" rel="noopener">Trailer</a></p>
        {asking ? (
          <div className="flip-actions" role="group" aria-label={`Did you like ${movie.title}?`}>
            <button className="btn" onClick={() => onVerdict(movie.id, 'liked')}>Liked it</button>
            <button className="btn" onClick={() => onVerdict(movie.id, 'disliked')}>Not for me</button>
          </div>
        ) : (
          <div className="flip-actions">
            <button className="btn primary" onClick={() => onPick(movie.id)}>Pick this</button>
            <button className="btn" onClick={() => setAsking(true)}>Seen it</button>
            <button className="btn" aria-pressed={saved} onClick={() => onSave(movie.id)}>{saved ? 'Saved' : 'Save'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
