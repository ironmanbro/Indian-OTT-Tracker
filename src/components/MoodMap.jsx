// Films placed by load (x) and intensity (y). Plain SVG; the viewBox scales it down to phone width.
// Optional: onSelect(id) makes each dot a focusable button; marker { load, intensity } draws a "You" ring.
const W = 400, H = 300, P = 28;
const x = (v) => P + (v ?? 0.5) * (W - 2 * P);
const y = (v) => H - P - (v ?? 0.5) * (H - 2 * P);
const KIND = { loved: 'loved', liked: 'liked', disliked: 'not for me' };

// Label each dot on the side with room (right half labels point left); skip a label that would sit on one already placed.
function place(films, taken) {
  const boxes = [...taken];
  const dots = [];
  const spread = films.map((f) => {
    const m = f.movie, cy = y(m.intensity);
    // films with near-equal mood would hide each other: step sideways until the dot is clear
    let cx = x(m.load);
    for (let i = 0; i < 6 && dots.some(([a, b]) => Math.hypot(a - cx, b - cy) < 9); i++) cx += cx > W / 2 ? -9 : 9;
    dots.push([cx, cy]);
    return { ...f, cx, cy };
  });
  return spread.map((f) => {
    const { movie: m, cx, cy } = f;
    const text = m.title.length > 16 ? m.title.slice(0, 15) + '…' : m.title;
    const w = text.length * 5.4, left = cx > W / 2;
    const x0 = left ? cx - 8 - w : cx + 8;
    // a label may sit on neither another label nor another film's dot
    const hit = boxes.some((b) => x0 < b[0] + b[2] && b[0] < x0 + w && cy - 5 < b[1] + 10 && b[1] < cy + 5)
      || dots.some(([a, b]) => (a !== cx || b !== cy) && a + 5 > x0 && a - 5 < x0 + w && Math.abs(b - cy) < 9);
    if (!hit) boxes.push([x0, cy - 5, w]);
    return { ...f, cx, cy, text, left, show: !hit };
  });
}

export default function MoodMap({ films, onSelect, marker, label }) {
  const mx = marker && x(marker.load), my = marker && y(marker.intensity);
  // the "You" label claims its spot first so film labels never cover it
  const dots = place(films, marker ? [[mx + 10, my - 5, 20]] : []);
  const keys = (id) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id); }
  };
  return (
    <figure className="moodmap">
      <svg viewBox={`0 0 ${W} ${H}`} role={onSelect ? 'group' : 'img'} aria-label={label || `Mood map of ${films.length} rated films, from easy on the brain to makes you think, and from soothing to thrilling`}>
        <rect className="mm-frame" x={P} y={P} width={W - 2 * P} height={H - 2 * P} rx="6" />
        <text className="mm-axis" x={W / 2} y={H - 8} textAnchor="middle">Easy on the brain → Makes you think</text>
        <text className="mm-axis" x={12} y={H / 2} textAnchor="middle" transform={`rotate(-90 12 ${H / 2})`}>Soothing → Thrilling</text>
        {dots.map(({ movie: m, kind, cx, cy, text, left, show }) => (
          <g
            key={m.id} className={`mm-dot ${kind || ''}`}
            {...(onSelect && { tabIndex: 0, role: 'button', 'aria-label': `Make ${m.title} tonight’s pick`, onClick: () => onSelect(m.id), onKeyDown: keys(m.id) })}
          >
            <title>{m.title}</title>
            <circle cx={cx} cy={cy} r="5" />
            {onSelect && <circle className="mm-hit" cx={cx} cy={cy} r="11" />}
          </g>
        ))}
        {/* labels after every dot, so no later dot paints over a label */}
        <g className="mm-labels" aria-hidden="true">
          {dots.filter((d) => d.show).map(({ movie: m, cx, cy, text, left }) => (
            <text key={m.id} x={left ? cx - 8 : cx + 8} y={cy + 4} textAnchor={left ? 'end' : 'start'}>{text}</text>
          ))}
        </g>
        {marker && (
          <g className="mm-you" aria-hidden="true">
            <circle cx={mx} cy={my} r="8" />
            <text x={mx + 12} y={my + 4}>You</text>
          </g>
        )}
      </svg>
      {!onSelect && (
        <ul className="sr-only">
          {films.map(({ movie: m, kind }) => <li key={m.id}>{m.title}, {KIND[kind] || kind}</li>)}
        </ul>
      )}
    </figure>
  );
}
