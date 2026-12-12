import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Poster from './Poster.jsx';
import { trailerUrl } from './links.js';

const EASE_OUT = [0.16, 1, 0.3, 1];
const EASE_IN = [0.7, 0, 0.84, 0];
const hm = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

// plat: { name, url, label } resolved by Tonight
export default function PickCard({ movie, plat, reason, onWatch, onSkip, onVerdict, saved, onSave }) {
  const [asking, setAsking] = useState(false);
  const rm = useReducedMotion();
  useEffect(() => setAsking(false), [movie.id]);
  const t = (duration, ease) => (rm ? { duration: 0 } : { duration, ease });
  const verdict = (kind) => { setAsking(false); onVerdict(kind); };

  return (
    <section className="pick" aria-live="polite">
      <div className="lit">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={movie.id} className="lit-frame"
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: t(0.3, EASE_OUT) }} exit={{ opacity: 0, transition: t(0.15, EASE_IN) }}
          >
            <Poster movie={movie} size="w500" eager />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="pick-info">
        <h1>{movie.title}</h1>
        <ul className="facts">
          {movie.year && <li>{movie.year}</li>}
          {movie.runtime > 0 && <li>{hm(movie.runtime)}</li>}
          {plat.label && <li className="on">{plat.label}</li>}
        </ul>
        <p className="stub">{reason}</p>
        <p className="links">
          <a href={trailerUrl(movie)} target="_blank" rel="noopener">Trailer</a>
          {movie.watch_link && <a href={movie.watch_link} target="_blank" rel="noopener">All places to watch</a>}
        </p>
        {asking ? (
          <div className="actions" role="group" aria-label={`Did you like ${movie.title}?`}>
            <button className="btn" onClick={() => verdict('liked')}>Liked it</button>
            <button className="btn" onClick={() => verdict('disliked')}>Not for me</button>
          </div>
        ) : (
          <div className="actions">
            <a className="btn primary" href={plat.url} target="_blank" rel="noopener" onClick={onWatch}>Watch on {plat.name}</a>
            <button className="btn" onClick={onSkip}>Not tonight</button>
            <button className="btn" onClick={() => setAsking(true)}>Seen it</button>
            <button className="btn" aria-pressed={saved} onClick={onSave}>{saved ? 'Saved' : 'Save'}</button>
          </div>
        )}
      </div>
    </section>
  );
}
