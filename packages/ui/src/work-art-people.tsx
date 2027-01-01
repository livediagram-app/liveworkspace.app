// livemanage's work in miniature: someone's timeline. In work-art's house style and contract (work-art.tsx): it draws into the
// box it is handed, in SVG user units, static. A person is a plain disc: no face, no name and no initials.
import { Bar, Paper, type WorkBox } from './work-art-parts';

type Box = WorkBox;

// Each record's dot: a catchup in the brand's gold, performance in blue, a meeting or comment in slate.
const RECORDS = ['fill-brand-500', 'fill-blue-500', 'fill-brand-500', 'fill-slate-300'] as const;

/** One person: a disc and a name's bar over a rail of dated records. */
export function MiniPerson({ x, y, w, h }: Box) {
  const pad = w * 0.08;
  const line = Math.max(1, h * 0.032);
  const headH = h * 0.27;
  const disc = headH * 0.3;
  const rail = x + pad + disc;
  const step = (h - headH - pad * 0.6) / RECORDS.length;
  return (
    <g>
      <Paper x={x} y={y} w={w} h={h} />
      <circle cx={rail} cy={y + headH / 2} r={disc} className="fill-brand-200" />
      <Bar
        x={rail + disc * 1.6}
        y={y + headH * 0.32}
        w={w * 0.34}
        h={line * 1.6}
        className="fill-slate-700"
      />
      <Bar x={rail + disc * 1.6} y={y + headH * 0.58} w={w * 0.22} h={line * 0.9} />
      <path d={`M${x} ${y + headH}H${x + w}`} className="stroke-slate-200" strokeWidth={0.6} />
      <path
        d={`M${rail} ${y + headH + step * 0.3}V${y + headH + step * 3.7}`}
        className="stroke-brand-200"
        strokeWidth={0.9}
      />
      {RECORDS.map((dot, i) => {
        const cy = y + headH + step * (i + 0.55);
        return (
          <g key={i}>
            <circle cx={rail} cy={cy} r={Math.max(1.2, disc * 0.34)} className={dot} />
            <Bar
              x={rail + disc * 1.6}
              y={cy - line * 1.3}
              w={w * (i % 2 ? 0.4 : 0.52)}
              h={line * 1.2}
              className="fill-slate-400"
            />
            <Bar x={rail + disc * 1.6} y={cy + line * 0.6} w={w * 0.34} h={line * 0.8} />
          </g>
        );
      })}
    </g>
  );
}
