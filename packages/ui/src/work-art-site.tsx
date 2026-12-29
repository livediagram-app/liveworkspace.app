// livesites's work in miniature: a landing page, a portfolio and a blog, each a published page of a site seen at its
// breakpoints (a website as a whole is livedesign's MiniWebsite, work-art-design.tsx). In work-art's house style and
// contract (work-art.tsx): each draws into the box it is handed, in SVG user units, static, with no colour of its own.

import { Bar, Paper, type WorkBox } from './work-art-parts';

type Box = WorkBox;

// ---- livesites -------------------------------------------------------------------------------------------------

/** A landing page at desktop width, its phone beside it: one big headline, the call to action and a strip of three
 *  logos under the fold; the phone stacks the same page. */
export function MiniLandingPage({ x, y, w, h }: Box) {
  const line = Math.max(1, h * 0.032);
  const phoneW = w * 0.26;
  const deskW = w - phoneW - w * 0.05;
  const pad = deskW * 0.08;
  const barH = h * 0.1;
  const heroY = y + barH + h * 0.12;
  const phoneH = h * 0.86;
  const phoneX = x + w - phoneW;
  const phoneY = y + h - phoneH;
  const ppad = phoneW * 0.14;
  return (
    <g>
      <Paper x={x} y={y} w={deskW} h={h} />
      <Bar
        x={x + pad}
        y={y + barH * 0.55}
        w={deskW * 0.12}
        h={line * 1.3}
        className="fill-brand-500"
      />
      {[0, 1].map((i) => (
        <Bar
          key={i}
          x={x + deskW * 0.62 + i * deskW * 0.13}
          y={y + barH * 0.6}
          w={deskW * 0.09}
          h={line}
          className="fill-slate-300"
        />
      ))}
      <Bar x={x + pad} y={heroY} w={deskW * 0.7} h={line * 2.6} className="fill-slate-700" />
      <Bar
        x={x + pad}
        y={heroY + line * 4}
        w={deskW * 0.5}
        h={line * 2.6}
        className="fill-slate-700"
      />
      <Bar
        x={x + pad}
        y={heroY + line * 8.4}
        w={deskW * 0.56}
        h={line}
        className="fill-slate-300"
      />
      <rect
        x={x + pad}
        y={heroY + line * 11}
        width={deskW * 0.24}
        height={line * 3.4}
        rx={line * 1.7}
        className="fill-brand-500"
      />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={x + pad + i * deskW * 0.28}
          y={y + h - h * 0.17}
          width={deskW * 0.2}
          height={h * 0.07}
          rx={h * 0.02}
          className="fill-slate-100"
        />
      ))}
      <rect
        x={phoneX}
        y={phoneY}
        width={phoneW}
        height={phoneH}
        rx={Math.min(5, phoneW * 0.16)}
        className="fill-white stroke-slate-300"
        strokeWidth={0.8}
      />
      <Bar
        x={phoneX + ppad}
        y={phoneY + phoneH * 0.12}
        w={phoneW * 0.66}
        h={line * 1.8}
        className="fill-slate-700"
      />
      <Bar
        x={phoneX + ppad}
        y={phoneY + phoneH * 0.12 + line * 3}
        w={phoneW * 0.48}
        h={line * 1.8}
        className="fill-slate-700"
      />
      <Bar x={phoneX + ppad} y={phoneY + phoneH * 0.34} w={phoneW * 0.62} h={line * 0.8} />
      <rect
        x={phoneX + ppad}
        y={phoneY + phoneH * 0.44}
        width={phoneW - ppad * 2}
        height={line * 3}
        rx={line * 1.5}
        className="fill-brand-500"
      />
      <rect
        x={phoneX + ppad}
        y={phoneY + phoneH * 0.6}
        width={phoneW - ppad * 2}
        height={phoneH * 0.28}
        rx={phoneW * 0.06}
        className="fill-brand-100"
      />
    </g>
  );
}

/** A portfolio: a name and a line about the work, then a grid of six project tiles in the brand's tones, one wide. */
export function MiniPortfolio({ x, y, w, h }: Box) {
  const pad = w * 0.07;
  const line = Math.max(1, h * 0.032);
  const gridY = y + h * 0.3;
  const gap = w * 0.03;
  const cols = 3;
  const tileW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const tileH = (y + h - pad * 0.8 - gridY - gap) / 2;
  const tones = [
    'fill-brand-200',
    'fill-brand-100',
    'fill-slate-200',
    'fill-slate-100',
    'fill-brand-300',
  ];
  return (
    <g>
      <Paper x={x} y={y} w={w} h={h} />
      <circle cx={x + pad + line * 2} cy={y + h * 0.11} r={line * 2} className="fill-brand-500" />
      <Bar
        x={x + pad + line * 5.2}
        y={y + h * 0.11 - line * 0.7}
        w={w * 0.2}
        h={line * 1.4}
        className="fill-slate-700"
      />
      <Bar x={x + pad} y={y + h * 0.19} w={w * 0.52} h={line} className="fill-slate-300" />
      {/* The wide tile: the latest project, across two columns. */}
      <rect
        x={x + pad}
        y={gridY}
        width={tileW * 2 + gap}
        height={tileH}
        rx={Math.min(2, tileW * 0.05)}
        className={tones[0]}
      />
      <rect
        x={x + pad + (tileW + gap) * 2}
        y={gridY}
        width={tileW}
        height={tileH}
        rx={Math.min(2, tileW * 0.05)}
        className={tones[1]}
      />
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={x + pad + i * (tileW + gap)}
          y={gridY + tileH + gap}
          width={tileW}
          height={tileH}
          rx={Math.min(2, tileW * 0.05)}
          className={tones[i + 2]}
        />
      ))}
    </g>
  );
}

/** A blog: the site's header, then two posts, each a picture beside its headline, date and opening lines, as a
 *  connected Articles section lists them. */
export function MiniBlog({ x, y, w, h }: Box) {
  const pad = w * 0.07;
  const line = Math.max(1, h * 0.03);
  const headH = h * 0.16;
  const postH = (h - headH - pad * 1.4) / 2;
  const picW = w * 0.3;
  return (
    <g>
      <Paper x={x} y={y} w={w} h={h} />
      <Bar
        x={x + pad}
        y={y + headH * 0.45}
        w={w * 0.16}
        h={line * 1.3}
        className="fill-brand-500"
      />
      {[0, 1, 2].map((i) => (
        <Bar
          key={i}
          x={x + w * 0.56 + i * w * 0.12}
          y={y + headH * 0.5}
          w={w * 0.08}
          h={line}
          className="fill-slate-300"
        />
      ))}
      <path d={`M${x} ${y + headH}H${x + w}`} className="stroke-slate-200" strokeWidth={0.6} />
      {[0, 1].map((i) => {
        const py = y + headH + pad * 0.6 + i * (postH + pad * 0.2);
        const tx = x + pad + picW + w * 0.05;
        return (
          <g key={i}>
            <rect
              x={x + pad}
              y={py}
              width={picW}
              height={postH * 0.84}
              rx={Math.min(2, picW * 0.05)}
              className={i === 0 ? 'fill-brand-200' : 'fill-brand-100'}
            />
            <Bar
              x={tx}
              y={py + postH * 0.06}
              w={w * 0.16}
              h={line * 0.8}
              className="fill-brand-400"
            />
            <Bar
              x={tx}
              y={py + postH * 0.24}
              w={w * 0.42}
              h={line * 1.6}
              className="fill-slate-700"
            />
            <Bar x={tx} y={py + postH * 0.5} w={w * 0.44} h={line * 0.9} />
            <Bar x={tx} y={py + postH * 0.66} w={w * 0.36} h={line * 0.9} />
          </g>
        );
      })}
    </g>
  );
}
