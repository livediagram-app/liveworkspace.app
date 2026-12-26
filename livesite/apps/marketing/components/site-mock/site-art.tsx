// Each example site's hero picture, drawn in its Theme: the bakery's loaves on a board, the software product's
// retention chart, and the practice's building in section. Plain shapes, so a frame stays light.

import type { SiteArt, SiteTheme } from './sites';

type Box = { x: number; y: number; w: number; h: number };

function Loaves({ x, y, w, h, theme }: Box & { theme: SiteTheme }) {
  const cx = x + w / 2;
  const cy = y + h * 0.58;
  const s = Math.min(w / 520, h / 400);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={theme.radius * 1.4} fill={theme.surface} />
      {/* The board, then three loaves on it: a round, a long one and a knot. */}
      <ellipse
        cx={cx}
        cy={cy + 90 * s}
        rx={230 * s}
        ry={34 * s}
        fill={theme.muted}
        opacity={0.18}
      />
      <ellipse cx={cx - 110 * s} cy={cy} rx={110 * s} ry={86 * s} fill="#C98A4B" />
      <path
        d={`M${cx - 170 * s} ${cy - 20 * s} q${60 * s} ${-30 * s} ${120 * s} 0 M${cx - 160 * s} ${cy + 18 * s} q${55 * s} ${-30 * s} ${110 * s} 0`}
        stroke="#F2D3A6"
        strokeWidth={7 * s}
        strokeLinecap="round"
        fill="none"
      />
      <rect
        x={cx + 10 * s}
        y={cy - 40 * s}
        width={190 * s}
        height={96 * s}
        rx={48 * s}
        fill="#A86A33"
      />
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1={cx + (44 + i * 38) * s}
          y1={cy - 26 * s}
          x2={cx + (64 + i * 38) * s}
          y2={cy + 40 * s}
          stroke="#E8C28E"
          strokeWidth={6 * s}
          strokeLinecap="round"
        />
      ))}
      <circle cx={cx + 40 * s} cy={cy - 120 * s} r={54 * s} fill="#D9A15F" />
      <circle cx={cx + 40 * s} cy={cy - 120 * s} r={24 * s} fill={theme.surface} opacity={0.55} />
      <rect x={x + 24} y={y + 24} width={150} height={38} rx={19} fill={theme.band} />
      <text
        x={x + 99}
        y={y + 49}
        textAnchor="middle"
        fontSize={16}
        fontWeight={600}
        fill={theme.bandInk}
        fontFamily={theme.body}
      >
        Ready 7am
      </text>
    </g>
  );
}

const BARS = [62, 48, 41, 29, 17];

function Chart({ x, y, w, h, theme }: Box & { theme: SiteTheme }) {
  const pad = Math.max(24, w * 0.06);
  const base = y + h - pad - 28;
  const top = y + pad + 70;
  const bw = (w - pad * 2) / (BARS.length * 1.6);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={theme.radius * 1.4} fill={theme.surface} />
      <text
        x={x + pad}
        y={y + pad + 18}
        fontSize={18}
        fontWeight={600}
        fill={theme.ink}
        fontFamily={theme.body}
      >
        Week 8 retention by first feature
      </text>
      <text x={x + pad} y={y + pad + 44} fontSize={15} fill={theme.muted} fontFamily={theme.body}>
        41,208 users
      </text>
      {BARS.map((v, i) => {
        const bh = ((base - top) * v) / 62;
        const bx = x + pad + i * bw * 1.6;
        return (
          <g key={i}>
            <rect
              x={bx}
              y={base - bh}
              width={bw}
              height={bh}
              rx={Math.min(6, theme.radius)}
              fill={i === 0 ? theme.accent : theme.muted}
              opacity={i === 0 ? 1 : 0.35}
            />
            <text
              x={bx + bw / 2}
              y={base - bh - 10}
              textAnchor="middle"
              fontSize={15}
              fill={theme.ink}
              fontFamily={theme.body}
            >
              {`${v}%`}
            </text>
          </g>
        );
      })}
      <line
        x1={x + pad}
        x2={x + w - pad}
        y1={base}
        y2={base}
        stroke={theme.muted}
        strokeOpacity={0.4}
        strokeWidth={1.5}
      />
    </g>
  );
}

function Section({ x, y, w, h, theme }: Box & { theme: SiteTheme }) {
  // A building cut through: ground, three floors, a pitched roof and a lantern, hatched walls.
  const gx = x + w * 0.12;
  const gw = w * 0.76;
  const ground = y + h * 0.82;
  const floor = h * 0.15;
  return (
    <g fill="none" stroke={theme.ink} strokeWidth={2}>
      <rect x={x} y={y} width={w} height={h} rx={theme.radius} fill={theme.surface} stroke="none" />
      <line x1={x + 16} x2={x + w - 16} y1={ground} y2={ground} strokeWidth={3} />
      {[1, 2, 3].map((i) => (
        <line key={i} x1={gx} x2={gx + gw} y1={ground - floor * i} y2={ground - floor * i} />
      ))}
      <line x1={gx} x2={gx} y1={ground} y2={ground - floor * 3} />
      <line x1={gx + gw} x2={gx + gw} y1={ground} y2={ground - floor * 3} />
      <path
        d={`M${gx - 10} ${ground - floor * 3} L${gx + gw / 2} ${ground - floor * 4.6} L${gx + gw + 10} ${ground - floor * 3}`}
      />
      <rect x={gx + gw / 2 - 18} y={ground - floor * 5.1} width={36} height={floor * 0.6} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line
          key={i}
          x1={gx - 8}
          x2={gx}
          y1={ground - 8 - i * 14}
          y2={ground - i * 14}
          strokeWidth={1}
        />
      ))}
      <circle
        cx={gx + gw * 0.7}
        cy={ground - floor * 1.5}
        r={7}
        fill={theme.accent}
        stroke="none"
      />
      <text
        x={x + 20}
        y={y + h - 18}
        fontSize={14}
        fill={theme.muted}
        stroke="none"
        fontFamily={theme.body}
      >
        014 · Section A–A · 1:200
      </text>
    </g>
  );
}

export function SiteArtwork({ art, theme, ...box }: Box & { art: SiteArt; theme: SiteTheme }) {
  if (art === 'loaves') return <Loaves {...box} theme={theme} />;
  if (art === 'chart') return <Chart {...box} theme={theme} />;
  return <Section {...box} theme={theme} />;
}
