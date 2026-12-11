'use client';

// The stage's pieces (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): the Living Prism as the light
// source (@liveworkspace/brand's own geometry, in each app's palette or the platform's slate), the beams of light it
// sends, the halos under each prism, the orbits, the cursor and the avatar orb. Each colour carries its light and dark
// shade as custom properties, and app/welcome/welcome-motion.css picks one by the page's `.dark` class, so the stage follows
// the appearance with no script. All of it is decorative: the step's heading and controls say what it shows.

import type { CSSProperties, ReactNode } from 'react';
import { BRAND_APPS, BrandMark, type BrandApp } from '@liveworkspace/brand';
import { PLATFORM_SITE } from '@liveworkspace/sites';

/** The six apps, in the welcome's order (the step bar's colours and the Start step's row). */
export const WELCOME_APPS: readonly BrandApp[] = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
];

/** An app's lit colour, light and dark: its prism's `vivid` stop. */
export function appGlow(app: BrandApp): { light: string; dark: string } {
  const { palettes } = BRAND_APPS[app];
  return { light: palettes.light.vivid, dark: palettes.dark.vivid };
}

/** `#rrggbb` at an alpha, for a glow's colour. */
export function tint(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

type Tone = { light: string; dark: string };
const tone = (c: string | Tone): Tone => (typeof c === 'string' ? { light: c, dark: c } : c);

/** Absolutely placed at (x, y) in the stage's own pixels. */
export function At({
  x,
  y,
  children,
  className = '',
  style,
}: {
  x: number;
  y: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`absolute ${className}`} style={{ left: x, top: y, ...style }}>
      {children}
    </div>
  );
}

/** A soft round glow centred on (x, y). */
export function Halo({
  x,
  y,
  r,
  color,
  alpha = 0.35,
  darkAlpha,
}: {
  x: number;
  y: number;
  r: number;
  color: string | Tone;
  alpha?: number;
  darkAlpha?: number;
}) {
  const c = tone(color);
  return (
    <span
      aria-hidden
      className="wl-halo absolute rounded-full"
      style={
        {
          left: x - r,
          top: y - r,
          width: 2 * r,
          height: 2 * r,
          '--wl-l': tint(c.light, alpha),
          '--wl-d': tint(c.dark, darkAlpha ?? alpha),
        } as CSSProperties
      }
    />
  );
}

/** A prism: an app's, or the platform's slate one (`app` null), drawn from the brand's own geometry. Always the
 *  compact mark, as the boards draw it: the full mark's white pulse dots and inner nodes read as specks round the
 *  glass on the dark stage. */
export function Prism({
  app,
  size,
  x,
  y,
  className = '',
}: {
  app: BrandApp | null;
  size: number;
  x?: number;
  y?: number;
  className?: string;
}) {
  const mark = (
    <BrandMark
      app={app ?? 'livediagram'}
      accentColor={app ? undefined : PLATFORM_SITE.accent}
      variant="compact"
      className={`block ${className}`}
      style={{ width: size, height: size }}
    />
  );
  if (x === undefined || y === undefined) return mark;
  return (
    <At x={x - size / 2} y={y - size / 2}>
      {mark}
    </At>
  );
}

export type BeamSpec = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: string | Tone;
  /** Half-width at each end. */
  w0?: number;
  w1?: number;
  /** Opacity at the start, light and dark. */
  opacity?: number;
  darkOpacity?: number;
  /** Its place in a sweep: the welcome's beams leave in turn. */
  order?: number;
  /** Drawn the other way: light travelling into the prism. */
  inward?: boolean;
};

/** Beams of light, fading from their start, in one SVG over the stage (multiplied on daybreak, screened at night). */
export function Beams({
  beams,
  width,
  height,
  sweep = false,
  id,
}: {
  beams: readonly BeamSpec[];
  width: number;
  height: number;
  sweep?: boolean;
  id: string;
}) {
  return (
    <svg
      aria-hidden
      className="wl-beams pointer-events-none absolute inset-0 overflow-visible"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        {beams.map((b, i) => {
          const c = tone(b.color);
          return (
            <linearGradient
              key={i}
              id={`${id}-${i}`}
              gradientUnits="userSpaceOnUse"
              x1={b.x0}
              y1={b.y0}
              x2={b.x1}
              y2={b.y1}
            >
              <stop
                offset="0"
                className="wl-stop"
                style={
                  {
                    '--wl-l': c.light,
                    '--wl-d': c.dark,
                    '--wl-ol': b.opacity ?? 0.45,
                    '--wl-od': b.darkOpacity ?? b.opacity ?? 0.7,
                  } as CSSProperties
                }
              />
              <stop
                offset="1"
                className="wl-stop wl-stop-end"
                style={{ '--wl-l': c.light, '--wl-d': c.dark } as CSSProperties}
              />
            </linearGradient>
          );
        })}
      </defs>
      {beams.map((b, i) => {
        const w0 = b.w0 ?? 4;
        const w1 = b.w1 ?? 36;
        const angle = Math.atan2(b.y1 - b.y0, b.x1 - b.x0);
        const nx = -Math.sin(angle);
        const ny = Math.cos(angle);
        const points = [
          [b.x0 + nx * w0, b.y0 + ny * w0],
          [b.x1 + nx * w1, b.y1 + ny * w1],
          [b.x1 - nx * w1, b.y1 - ny * w1],
          [b.x0 - nx * w0, b.y0 - ny * w0],
        ]
          .map(([x, y]) => `${x!.toFixed(1)},${y!.toFixed(1)}`)
          .join(' ');
        return (
          <polygon
            key={i}
            points={points}
            fill={`url(#${id}-${i})`}
            className={sweep ? (b.inward ? 'wl-beam-in' : 'wl-beam') : undefined}
            style={
              {
                transformOrigin: `${b.inward ? b.x1 : b.x0}px ${b.inward ? b.y1 : b.y0}px`,
                '--wl-i': b.order ?? i,
              } as CSSProperties
            }
          />
        );
      })}
    </svg>
  );
}

/** A faint elliptical orbit around (cx, cy). */
export function Orbit({
  cx,
  cy,
  rx,
  ry,
  rotate = 0,
  width,
  height,
  faint = false,
}: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotate?: number;
  width: number;
  height: number;
  faint?: boolean;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-visible"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        strokeWidth={1.2}
        className={`wl-orbit ${faint ? 'opacity-70' : ''}`}
        transform={`rotate(${rotate} ${cx} ${cy})`}
      />
    </svg>
  );
}

/** A curved or straight line between two points, solid or dashed (an invitation not yet answered). */
export function Link({
  d,
  color,
  dashed = false,
  width,
  height,
  strokeWidth = 1.5,
}: {
  d: string;
  color: string;
  dashed?: boolean;
  width: number;
  height: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-visible"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={dashed ? '4 6' : undefined}
        className={dashed ? 'wl-dash' : undefined}
      />
    </svg>
  );
}

/** A collaborator's cursor, with their name on its tag. */
export function Cursor({ fill, name, size = 26 }: { fill: string; name?: string; size?: number }) {
  return (
    <span aria-hidden className="relative inline-block" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        className="block overflow-visible drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]"
      >
        <path
          d="M3 2.5L3 20.5L8.2 15.6L11.6 22.6L14.6 21.2L11.3 14.3L18.6 14.3Z"
          fill={fill}
          stroke="#fff"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      </svg>
      {name ? (
        <span
          className="absolute whitespace-nowrap rounded-[7px_7px_7px_2px] px-2.5 pb-[5px] pt-1 text-[13px] font-semibold leading-tight text-white"
          style={{
            left: size * 0.72,
            top: size * 0.82,
            background: fill,
            boxShadow: `0 6px 16px -6px ${tint(fill.startsWith('#') ? fill : '#6d28d9', 0.6)}`,
          }}
        >
          {name}
        </span>
      ) : null}
    </span>
  );
}

/** A round avatar: initials on a colour, or an icon on glass for someone only invited. */
export function Disc({
  size,
  fill,
  ring,
  children,
  glass = false,
}: {
  size: number;
  fill: string;
  ring?: string;
  children: ReactNode;
  glass?: boolean;
}) {
  // Initials go through the optical centre; an icon is drawn centred already.
  const glyph =
    typeof children === 'string' ? (
      <span className="text-optical-centre">{children}</span>
    ) : (
      children
    );
  return (
    <span
      aria-hidden
      className={`flex items-center justify-center rounded-full font-bold text-white ${glass ? 'wl-glass-disc' : ''}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.3)),
        background: glass ? undefined : fill,
        boxShadow: `inset 0 0 0 ${glass ? 1.5 : 0}px ${fill}, 0 0 30px ${tint(ring ?? fill, 0.5)}`,
        color: glass ? fill : undefined,
      }}
    >
      {glyph}
    </span>
  );
}

/** A round satellite: a service's mark on glass, lit in its colour once it is on. */
export function Satellite({
  size,
  color,
  lit,
  children: icon,
}: {
  size: number;
  color: string;
  lit: boolean;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className="wl-satellite flex items-center justify-center rounded-full wl-ease"
      data-lit={lit || undefined}
      style={
        {
          width: size,
          height: size,
          '--wl-ring': tint(color, 0.7),
          '--wl-glow': tint(color, 0.45),
        } as CSSProperties
      }
    >
      {icon}
    </span>
  );
}

/** Two lines of a label under a picture in the stage: the name, and a quieter line. */
export function StageLabel({ title, sub }: { title: string; sub?: string }) {
  return (
    <span className="flex flex-col items-center gap-[3px] whitespace-nowrap text-center">
      <span className="text-[13px] font-semibold leading-tight text-slate-950 dark:text-slate-50">
        {title}
      </span>
      {sub ? (
        <span className="text-xs font-medium leading-tight text-slate-600 dark:text-slate-400">
          {sub}
        </span>
      ) : null}
    </span>
  );
}
