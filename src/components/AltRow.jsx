import { motion, useReducedMotion } from 'framer-motion';
import Poster from './Poster.jsx';

export default function AltRow({ items, onPick }) {
  const rm = useReducedMotion();
  const transition = rm ? { duration: 0 } : { duration: 0.3, ease: [0.16, 1, 0.3, 1] };
  return (
    <section>
      <div className="row-head"><h2>Also close to your mood</h2><span>Tap one to make it tonight’s pick</span></div>
      <div className="row">
        {items.map(({ movie, plat }) => (
          <motion.button layout transition={transition} key={movie.id} className="alt" onClick={() => onPick(movie.id)}>
            <div className="ph"><Poster movie={movie} /></div>
            <b>{movie.title}</b>
            <small>{plat.name}</small>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
