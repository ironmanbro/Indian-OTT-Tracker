// Films you rated, placed by load (x) and intensity (y). Plain SVG; the viewBox scales it down to phone width.
const W = 400, H = 300, P = 28;
const x = (v) => P + (v ?? 0.5) * (W - 2 * P);
const y = (v) => H - P - (v ?? 0.5) * (H - 2 * P);

// Label each dot on the side with room (right half labels point left); skip a label that would sit on one already placed.
function place(films) {
  const boxes = [];
  return films.map((f) => {
    const m = f.movie, cx = x(m.load), cy = y(m.intensity);
    const text = m.title.length > 16 ? m.title.slice(0, 15) + '…' : m.title;
    const w = text.length * 5.4, left = cx > W / 2;
    const x0 = left ? cx - 8 - w : cx + 8;
    const hit = boxes.some((b) => x0 < b[0] + b[2] && b[0] < x0 + w && cy - 5 < b[1] + 10 && b[1] < cy + 5);
    if (!hit) boxes.push([x0, cy - 5, w]);
    return { ...f, cx, cy, text, left, show: !hit };
  });
}

export default function MoodMap({ films }) {
  const dots = place(films);
  return (
    <figure className="moodmap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Mood map of ${films.length} rated films, from easy on the brain to makes you think, and from soothing to thrilling`}>
        <rect className="mm-frame" x={P} y={P} width={W - 2 * P} height={H - 2 * P} rx="6" />
        <text className="mm-axis" x={W / 2} y={H - 8} textAnchor="middle">Easy on the brain → Makes you think</text>
        <text className="mm-axis" x={12} y={H / 2} textAnchor="middle" transform={`rotate(-90 12 ${H / 2})`}>Soothing → Thrilling</text>
        {dots.map(({ movie: m, kind, cx, cy, text, left, show }) => (
          <g key={m.id} className={`mm-dot ${kind}`}>
            <title>{m.title}</title>
            <circle cx={cx} cy={cy} r="5" />
            {show && <text x={left ? cx - 8 : cx + 8} y={cy + 4} textAnchor={left ? 'end' : 'start'}>{text}</text>}
          </g>
        ))}
      </svg>
      <ul className="sr-only">
        {films.map(({ movie: m, kind }) => <li key={m.id}>{m.title}, {kind === 'disliked' ? 'not for me' : kind}</li>)}
      </ul>
    </figure>
  );
}
