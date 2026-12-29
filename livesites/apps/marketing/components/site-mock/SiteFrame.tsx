// One example site's home page drawn at one breakpoint (docs/specs/019-marketing/marketing-site.md "Example
// sites"): its header, hero, a section of cards, a band and its footer, laid out the way a page reflows from Desktop
// to Tablet to Phone. Drawn in the page's own units (1440, 834 or 402 wide), so a frame scales to any size, and set
// in the site's Theme. With `build`, each section rises in turn (app/hero-scenes/site.css), the way a page fills
// as its sections are added.

import type { CSSProperties, ReactNode } from 'react';
import { SiteArtwork } from './site-art';
import {
  BREAKPOINT_WIDTH,
  type Breakpoint,
  type ExampleSite,
  type SiteCard,
  type SiteTheme,
} from './sites';

/** `text` broken into lines no wider than `width`, at an average letter `size * factor` wide. */
export function wrap(text: string, width: number, size: number, factor: number): string[] {
  const max = Math.max(4, Math.floor(width / (size * factor)));
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const BODY_WIDTH = 0.5;

type Metrics = {
  pad: number;
  nav: number;
  name: number;
  link: number;
  h1: number;
  lead: number;
  button: number;
  h2: number;
  columns: number;
  cards: number;
  gap: number;
};

const METRICS: Record<Breakpoint, Metrics> = {
  desktop: {
    pad: 72,
    nav: 84,
    name: 26,
    link: 16,
    h1: 78,
    lead: 20,
    button: 54,
    h2: 36,
    columns: 4,
    cards: 4,
    gap: 20,
  },
  tablet: {
    pad: 48,
    nav: 76,
    name: 24,
    link: 16,
    h1: 62,
    lead: 19,
    button: 52,
    h2: 32,
    columns: 2,
    cards: 2,
    gap: 18,
  },
  phone: {
    pad: 22,
    nav: 62,
    name: 21,
    link: 15,
    h1: 42,
    lead: 17,
    button: 48,
    h2: 27,
    columns: 1,
    cards: 2,
    gap: 14,
  },
};

/** A section's place in the build: its class and delay, or nothing when the frame is drawn settled. */
function rise(
  build: number | undefined,
  step: number,
): { className?: string; style?: CSSProperties } {
  if (build === undefined) return {};
  return {
    className: 'ss-a ss-rise',
    style: { '--d': `${build + step * 0.45}s` } as CSSProperties,
  };
}

function Button({
  x,
  y,
  label,
  size,
  height,
  theme,
  filled,
}: {
  x: number;
  y: number;
  label: string;
  size: number;
  height: number;
  theme: SiteTheme;
  filled: boolean;
}) {
  const width = label.length * size * 0.56 + height * 0.9;
  const r = Math.min(theme.radius * 1.6, height / 2);
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={r}
        fill={filled ? theme.accent : 'none'}
        stroke={filled ? 'none' : theme.ink}
        strokeOpacity={0.35}
        strokeWidth={1.5}
      />
      <text
        x={x + width / 2}
        y={y + height / 2 + size * 0.36}
        textAnchor="middle"
        fontSize={size}
        fontWeight={600}
        fontFamily={theme.body}
        fill={filled ? theme.accentInk : theme.ink}
      >
        {label}
      </text>
    </g>
  );
}

function Card({
  card,
  x,
  y,
  w,
  h,
  theme,
  size,
}: {
  card: SiteCard;
  x: number;
  y: number;
  w: number;
  h: number;
  theme: SiteTheme;
  size: number;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={theme.radius} fill={theme.surface} />
      <text
        x={x + 20}
        y={y + 32}
        fontSize={size * 0.8}
        fontWeight={600}
        fill={theme.accent}
        fontFamily={theme.body}
      >
        {card.tag}
      </text>
      <text
        x={x + 20}
        y={y + 32 + size * 1.7}
        fontSize={size * 1.3}
        fontWeight={theme.headingWeight}
        fill={theme.ink}
        fontFamily={theme.heading}
      >
        {card.title}
      </text>
      <text
        x={x + 20}
        y={y + 32 + size * 3.1}
        fontSize={size * 0.9}
        fill={theme.muted}
        fontFamily={theme.body}
      >
        {card.meta}
      </text>
      {card.aside ? (
        <text
          x={x + 20}
          y={y + h - 22}
          fontSize={size}
          fontWeight={600}
          fill={theme.ink}
          fontFamily={theme.body}
        >
          {card.aside}
        </text>
      ) : null}
    </g>
  );
}

function Lines({
  lines,
  x,
  y,
  size,
  leading,
  fill,
  family,
  weight,
  anchor,
}: {
  lines: string[];
  x: number;
  y: number;
  size: number;
  leading: number;
  fill: string;
  family: string;
  weight?: number;
  anchor?: 'middle';
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={fill}
      fontFamily={family}
      fontWeight={weight}
      textAnchor={anchor}
    >
      {lines.map((line, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : size * leading}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** Where a page's parts sit, in page units: the list and band sections' tops and the hero heading's box. */
export type PageAnchors = {
  list: number;
  band: number;
  heading: { x: number; y: number; w: number; h: number };
};

/** The drawing's groups and its height, so a frame can crop it or a caller can stack it. */
export function sitePage(
  site: ExampleSite,
  bp: Breakpoint,
  theme: SiteTheme = site.theme,
  build?: number,
  /** The hero's heading centred, as an alignment set at one breakpoint draws it. */
  options: { centreHeading?: boolean } = {},
): { height: number; body: ReactNode; anchors: PageAnchors } {
  const W = BREAKPOINT_WIDTH[bp];
  const m = METRICS[bp];
  const inner = W - m.pad * 2;
  const wide = bp === 'desktop';
  const parts: ReactNode[] = [];

  // The header: the name, the nav (a menu button on a phone) and the call to action.
  parts.push(
    <g key="nav" {...rise(build, 0)}>
      <text
        x={m.pad}
        y={m.nav / 2 + m.name * 0.35}
        fontSize={m.name}
        fontWeight={theme.headingWeight}
        fill={theme.ink}
        fontFamily={theme.heading}
      >
        {site.name}
      </text>
      {bp === 'phone' ? (
        <g stroke={theme.ink} strokeWidth={2.4} strokeLinecap="round">
          {[-7, 0, 7].map((dy) => (
            <line
              key={dy}
              x1={W - m.pad - 24}
              x2={W - m.pad}
              y1={m.nav / 2 + dy}
              y2={m.nav / 2 + dy}
            />
          ))}
        </g>
      ) : (
        <>
          {site.nav.map((item, i) => (
            <text
              key={item}
              x={W - m.pad - (wide ? 230 : 210) - (site.nav.length - 1 - i) * (wide ? 96 : 82)}
              y={m.nav / 2 + m.link * 0.35}
              fontSize={m.link}
              fill={theme.muted}
              fontFamily={theme.body}
              textAnchor="end"
            >
              {item}
            </text>
          ))}
          <Button
            x={W - m.pad - (wide ? 200 : 180)}
            y={m.nav / 2 - 20}
            label={site.cta}
            size={m.link - 1}
            height={40}
            theme={theme}
            filled
          />
        </>
      )}
    </g>,
  );

  // The hero: words beside the picture from Desktop, over it below.
  let y = m.nav + (wide ? 56 : 36);
  const textWidth = wide ? 560 : inner;
  const eyebrow = wrap(site.eyebrow, textWidth, m.link - 1, BODY_WIDTH);
  const h1 = wrap(site.heading, textWidth, m.h1, theme.headingWidth);
  const lead = wrap(site.body, textWidth, m.lead, BODY_WIDTH).slice(0, bp === 'phone' ? 4 : 3);
  const heroTop = y;
  const eyebrowY = y + m.link;
  const h1Y = eyebrowY + 22 + m.h1 * 0.9;
  const leadY = h1Y + (h1.length - 1) * m.h1 * 0.98 + m.lead * 2.1;
  const buttonsY = leadY + (lead.length - 1) * m.lead * 1.5 + 30;
  const textBottom = buttonsY + m.button;
  const artBox = wide
    ? {
        x: m.pad + 620,
        y: heroTop,
        w: W - m.pad - (m.pad + 620),
        h: Math.max(400, textBottom - heroTop),
      }
    : { x: m.pad, y: textBottom + 32, w: inner, h: bp === 'phone' ? 210 : 300 };
  parts.push(
    <g key="hero" {...rise(build, 1)}>
      <Lines
        lines={eyebrow}
        x={m.pad}
        y={eyebrowY}
        size={m.link - 1}
        leading={1.4}
        fill={theme.muted}
        family={theme.body}
      />
      <Lines
        lines={h1}
        x={options.centreHeading ? m.pad + textWidth / 2 : m.pad}
        anchor={options.centreHeading ? 'middle' : undefined}
        y={h1Y}
        size={m.h1}
        leading={0.98}
        fill={theme.ink}
        family={theme.heading}
        weight={theme.headingWeight}
      />
      <Lines
        lines={lead}
        x={m.pad}
        y={leadY}
        size={m.lead}
        leading={1.5}
        fill={theme.muted}
        family={theme.body}
      />
      <Button
        x={m.pad}
        y={buttonsY}
        label={site.primary}
        size={m.link}
        height={m.button}
        theme={theme}
        filled
      />
      <Button
        x={m.pad + site.primary.length * m.link * 0.56 + m.button * 0.9 + 14}
        y={buttonsY}
        label={site.secondary}
        size={m.link}
        height={m.button}
        theme={theme}
        filled={false}
      />
      <SiteArtwork art={site.art} theme={theme} {...artBox} />
    </g>,
  );
  y = Math.max(textBottom, artBox.y + artBox.h) + (wide ? 80 : 56);

  // A section of cards: four across on Desktop, two on Tablet, one on a Phone.
  const listTop = y;
  const cardW = (inner - m.gap * (m.columns - 1)) / m.columns;
  const cardH = bp === 'phone' ? 150 : 176;
  const rows = Math.ceil(m.cards / m.columns);
  parts.push(
    <g key="list" {...rise(build, 2)}>
      <text
        x={m.pad}
        y={y + m.h2}
        fontSize={m.h2}
        fontWeight={theme.headingWeight}
        fill={theme.ink}
        fontFamily={theme.heading}
      >
        {site.listTitle}
      </text>
      <text
        x={W - m.pad}
        y={y + m.h2}
        fontSize={m.link - 1}
        fill={theme.muted}
        fontFamily={theme.body}
        textAnchor="end"
      >
        {site.listAside}
      </text>
      {site.cards.slice(0, m.cards).map((card, i) => (
        <Card
          key={card.title}
          card={card}
          x={m.pad + (i % m.columns) * (cardW + m.gap)}
          y={y + m.h2 + 28 + Math.floor(i / m.columns) * (cardH + m.gap)}
          w={cardW}
          h={cardH}
          theme={theme}
          size={m.link}
        />
      ))}
    </g>,
  );
  y += m.h2 + 28 + rows * cardH + (rows - 1) * m.gap + (wide ? 72 : 48);

  // The band: a strong colour, one line of invitation and its button.
  const bandTop = y;
  const bandBody = wrap(site.band.body, wide ? 640 : inner - 40, m.lead, BODY_WIDTH);
  const bandH = (wide ? 150 : 170) + bandBody.length * m.lead * 1.4;
  parts.push(
    <g key="band" {...rise(build, 3)}>
      <rect x={0} y={y} width={W} height={bandH} fill={theme.band} />
      <text
        x={m.pad}
        y={y + 40 + m.h2}
        fontSize={m.h2}
        fontWeight={theme.headingWeight}
        fill={theme.bandInk}
        fontFamily={theme.heading}
      >
        {site.band.title}
      </text>
      <Lines
        lines={bandBody}
        x={m.pad}
        y={y + 40 + m.h2 + m.lead * 1.8}
        size={m.lead}
        leading={1.4}
        fill={theme.bandInk}
        family={theme.body}
      />
      <Button
        x={wide ? W - m.pad - 200 : m.pad}
        y={wide ? y + bandH / 2 - m.button / 2 : y + bandH - m.button - 30}
        label={site.band.button}
        size={m.link}
        height={m.button}
        theme={{ ...theme, accent: theme.bandInk, accentInk: theme.band }}
        filled
      />
    </g>,
  );
  y += bandH;

  parts.push(
    <g key="foot" {...rise(build, 4)}>
      <text x={m.pad} y={y + 44} fontSize={m.link - 2} fill={theme.muted} fontFamily={theme.body}>
        {`© 2026 ${site.name}`}
      </text>
    </g>,
  );
  y += 72;

  return {
    height: y,
    anchors: {
      list: listTop,
      band: bandTop,
      heading: {
        x: m.pad,
        y: h1Y - m.h1 * 0.8,
        w: textWidth,
        h: (h1.length - 1) * m.h1 * 0.98 + m.h1 * 1.05,
      },
    },
    body: (
      <>
        <rect width={W} height={y} fill={theme.bg} />
        {parts}
      </>
    ),
  };
}

/**
 * One frame: the page at `bp`, cropped to `crop` of its height when given (a frame on the canvas shows its top),
 * as an `<svg>` that fills its box. Decorative: whoever draws it names what it shows.
 */
export function SiteFrame({
  site,
  bp,
  theme,
  crop,
  build,
  className,
}: {
  site: ExampleSite;
  bp: Breakpoint;
  theme?: SiteTheme;
  crop?: number;
  build?: number;
  className?: string;
}) {
  const page = sitePage(site, bp, theme, build);
  const W = BREAKPOINT_WIDTH[bp];
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${crop ?? page.height}`}
      preserveAspectRatio="xMidYMin slice"
      className={className}
    >
      {page.body}
    </svg>
  );
}
