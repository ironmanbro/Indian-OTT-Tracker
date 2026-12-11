// Films you rated, placed by load (x) and intensity (y). Plain SVG; the viewBox scales it down to phone width.
const W = 400, H = 300, P = 28;
const x = (v) => P + (v ?? 0.5) * (W - 2 * P);
const y = (v) => H - P - (v ?? 0.5) * (H - 2 * P);

export default function MoodMap({ films }) {
  return (
    <figure className="moodmap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Mood map of ${films.length} rated films, from easy on the brain to makes you think, and from soothing to thrilling`}>
        <rect className="mm-frame" x={P} y={P} width={W - 2 * P} height={H - 2 * P} rx="6" />
        <text className="mm-axis" x={W / 2} y={H - 8} textAnchor="middle">Easy on the brain → Makes you think</text>
        <text className="mm-axis" x={12} y={H / 2} textAnchor="middle" transform={`rotate(-90 12 ${H / 2})`}>Soothing → Thrilling</text>
        {films.map(({ movie: m, kind }) => (
          <g key={m.id} className={`mm-dot ${kind}`}>
            <circle cx={x(m.load)} cy={y(m.intensity)} r="5" />
            <text x={x(m.load) + 8} y={y(m.intensity) + 4}>{m.title}</text>
          </g>
        ))}
      </svg>
      <ul className="sr-only">
        {films.map(({ movie: m, kind }) => <li key={m.id}>{m.title}, {kind === 'disliked' ? 'not for me' : kind}</li>)}
      </ul>
    </figure>
  );
}
