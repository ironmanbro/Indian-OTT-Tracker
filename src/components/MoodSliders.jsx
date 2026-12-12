const word = (v, words) => words[v < 0.34 ? 0 : v < 0.67 ? 1 : 2];

const DIALS = [
  { key: 'load', q: 'How’s your head today?', label: 'Brain energy', words: ['Tired', 'Okay', 'Sharp'] },
  { key: 'intensity', q: 'What do you want to feel?', label: 'Feeling', words: ['Calm', 'In between', 'Thrilled'] },
];

export default function MoodSliders({ mood, onChange }) {
  return (
    <section className="mood" aria-label="Tonight’s mood">
      {DIALS.map(({ key, q, label, words }) => {
        const now = word(mood[key], words);
        return (
          <div key={key}>
            <p className="q" id={`q-${key}`}>{q}</p>
            <input
              type="range" min="0" max="100" value={Math.round(mood[key] * 100)}
              aria-label={label} aria-describedby={`q-${key}`} aria-valuetext={now}
              onChange={(e) => onChange({ ...mood, [key]: e.target.value / 100 })}
            />
            <div className="ends" aria-hidden="true">
              {words.map((w) => <span key={w} className={w === now ? 'on' : undefined}>{w}</span>)}
            </div>
          </div>
        );
      })}
    </section>
  );
}
