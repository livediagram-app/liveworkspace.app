// A kit's picture (liveworkspace/docs/specs/010-site/site.md "Start a Project", "The kits' pictures"): a small scene
// of what the project makes. Each part is drawn as what its template opens to (kit-art-pieces.tsx), on a card in its
// own app's colours, laid out the kit's way (kit-art.ts), over a wash of the kit's own hue, with the kit's motif on a
// medallion (kit-art-motifs.tsx): a rocket for a launch, a mortarboard for a course. One static SVG, no fetched
// assets; decorative, as the card names the kit and reads its parts out in words.
import '@liveworkspace/explorer/work-art.css';
import './kit-art.css';
import { useId, type CSSProperties } from 'react';
import type { App, Kit, KitPart } from '@liveworkspace/index-client';
import { BRAND_APPS, type BrandStep } from '@liveworkspace/brand';
import { MotifGlyph } from './kit-art-motifs';
import { lookOf } from './kit-art-pieces';
import { CANVAS, KIT_ART, LAYOUTS, hueVars, type Slot } from './kit-art';

// An app's ramp as the `--wk-*` steps work-art.css maps onto `brand`, so a piece draws in its own app's colours.
const STEPS: readonly BrandStep[] = [50, 100, 200, 300, 400, 500, 600, 700];
const ramps = new Map<App, CSSProperties>();
function rampOf(app: App): CSSProperties {
  let vars = ramps.get(app);
  if (!vars) {
    const { ramp } = BRAND_APPS[app];
    vars = Object.fromEntries(STEPS.map((s) => [`--wk-${s}`, ramp[s]])) as CSSProperties;
    ramps.set(app, vars);
  }
  return vars;
}

/** The parts in drawing order, back to front: the kit's order, its lead piece moved to the front. */
function inOrder(kit: Kit): readonly KitPart[] {
  const lead = KIT_ART[kit.id].lead;
  return [...kit.parts.filter((p) => p.slot !== lead), ...kit.parts.filter((p) => p.slot === lead)];
}

/** One piece: its app's card, the template's picture on it, turned and set where its slot says. */
function Piece({ part, at, shadow }: { part: KitPart; at: Slot; shadow: string }) {
  const look = lookOf(part);
  const w = at.s * Math.sqrt(look.ratio);
  const h = at.s / Math.sqrt(look.ratio);
  const edge = Math.max(3, at.s * 0.05);
  const box = { x: -w / 2, y: -h / 2, w, h };
  return (
    <g
      data-piece={look.id}
      className="lw-work-art"
      style={rampOf(part.app)}
      transform={`translate(${at.x} ${at.y}) rotate(${at.r})`}
      filter={`url(#${shadow})`}
    >
      <rect
        x={box.x - edge}
        y={box.y - edge}
        width={w + edge * 2}
        height={h + edge * 2}
        rx={edge * 1.6}
        className="fill-brand-100"
      />
      {look.paper && (
        <rect
          x={box.x}
          y={box.y}
          width={w}
          height={h}
          rx={Math.min(3, w * 0.04)}
          className="fill-white"
        />
      )}
      {look.draw(box)}
    </g>
  );
}

/** The kit's picture: its pieces laid out its way over its hue, under its motif. */
export function KitFileArt({ kit }: { kit: Kit }) {
  const id = useId().replace(/:/g, '');
  const art = KIT_ART[kit.id];
  const layout = LAYOUTS[art.layout];
  const parts = inOrder(kit);
  const slots: readonly Slot[] =
    parts.length >= 5 ? layout.five : [...layout.four.slice(0, parts.length - 1), layout.four[3]];
  const { medal } = layout;
  const wash = `${id}-wash`;
  const glow = `${id}-glow`;
  const shadow = `${id}-shadow`;
  return (
    <span aria-hidden className="relative block h-36 overflow-hidden">
      <svg
        viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
        data-kit-art={kit.id}
        data-motif={art.motif}
        style={hueVars(art.hue)}
        className="kit-art lw-work-art absolute inset-0 block h-full w-full"
      >
        <defs>
          <linearGradient id={wash} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--kw1)' }} />
            <stop offset="1" style={{ stopColor: 'var(--kw2)' }} />
          </linearGradient>
          <radialGradient id={glow}>
            <stop offset="0.35" style={{ stopColor: 'var(--kglow)' }} />
            <stop offset="1" style={{ stopColor: 'var(--kglow)', stopOpacity: 0 }} />
          </radialGradient>
          <filter id={shadow} x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" style={{ floodColor: 'var(--kshadow)' }} />
          </filter>
        </defs>
        <rect width={CANVAS.w} height={CANVAS.h} fill={`url(#${wash})`} />
        <circle cx={medal.x} cy={medal.y} r={medal.r * 2.4} fill={`url(#${glow})`} />
        <g className="transition-transform duration-micro motion-safe:group-hover:-translate-y-0.5">
          {parts.map((part, i) => (
            <Piece key={part.slot} part={part} at={slots[i]!} shadow={shadow} />
          ))}
        </g>
        <g filter={`url(#${shadow})`}>
          <circle
            cx={medal.x}
            cy={medal.y}
            r={medal.r}
            className="fill-white"
            stroke="var(--kring)"
            strokeWidth={Math.max(2, medal.r * 0.1)}
          />
          <MotifGlyph motif={art.motif} cx={medal.x} cy={medal.y} size={medal.r * 1.3} />
        </g>
      </svg>
    </span>
  );
}
