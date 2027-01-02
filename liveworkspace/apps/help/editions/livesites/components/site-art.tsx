// The pieces livesites's help art draws a site with (liveworkspace/docs/specs/017-help/help-centre.md "livesites"): a
// page of a site as the editor's frames show it (livesites/docs/specs/004-interface-design/site-editor.md "The
// canvas"), at Desktop, Tablet or Phone, with its header, hero, a row of cards and its footer; the label over a frame;
// and a segmented control. The editor's chrome round them is ./site-chrome.tsx. Built from the shared help-site
// kit, in its colour classes, so each reads in light and dark.

import { Label } from '@liveworkspace/help-site/art/primitives';

export type Breakpoint = 'desktop' | 'tablet' | 'phone';

/** The three breakpoints, their names and widths (livesites/docs/specs/030-site/site-model.md). */
export const BREAKPOINTS: { id: Breakpoint; name: string; width: number }[] = [
  { id: 'desktop', name: 'Desktop', width: 1440 },
  { id: 'tablet', name: 'Tablet', width: 834 },
  { id: 'phone', name: 'Phone', width: 402 },
];

/** Which part of a page is picked out: outlined in the brand colour. */
export type PagePart = 'header' | 'hero' | 'cards' | 'footer';

/** A bar of text, as a site page draws a line of words. */
function Line({
  x,
  y,
  w,
  h,
  className,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  className: string;
}) {
  return <rect x={x} y={y} width={Math.max(2, w)} height={h} rx={h / 2} className={className} />;
}

/** One page of a site in a frame, laid out for its breakpoint: Desktop puts the hero's words beside its picture and
 *  four cards in a row, Tablet keeps the hero side by side with two cards a row, Phone stacks everything. `accent`
 *  is the theme's accent fill class; `pick` outlines one part, as a selection does. */
export function SitePage({
  x,
  y,
  w,
  h,
  at = 'desktop',
  accent = 'fill-brand-500',
  pick,
  ghost,
  title,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  at?: Breakpoint;
  accent?: string;
  pick?: PagePart;
  /** Outlines `pick` as the other frames show the selection: dashed and faint. */
  ghost?: boolean;
  /** The words on the header, when there is room for them. */
  title?: string;
}) {
  const phone = at === 'phone';
  const pad = Math.max(3, w * (phone ? 0.08 : 0.06));
  const headerH = Math.max(8, h * (phone ? 0.08 : 0.11));
  const footerH = Math.max(6, h * 0.08);
  const bodyY = y + headerH;
  const bodyH = h - headerH - footerH;
  const heroH = bodyH * (phone ? 0.5 : 0.52);
  const cardsY = bodyY + heroH + bodyH * 0.06;
  const cardsH = bodyH - heroH - bodyH * 0.12;
  const line = Math.max(1.4, h * 0.022);
  const parts: Record<PagePart, { x: number; y: number; w: number; h: number }> = {
    header: { x, y, w, h: headerH },
    hero: { x, y: bodyY, w, h: heroH },
    cards: { x, y: cardsY - 2, w, h: cardsH + 4 },
    footer: { x, y: y + h - footerH, w, h: footerH },
  };

  // The hero: words and a button, with a picture beside them (Desktop, Tablet) or under them (Phone).
  const heroWords = phone ? w - pad * 2 : (w - pad * 3) * 0.55;
  const picX = phone ? x + pad : x + pad * 2 + heroWords;
  const picY = phone ? bodyY + heroH * 0.52 : bodyY + heroH * 0.16;
  const picW = phone ? w - pad * 2 : w - pad * 3 - heroWords;
  const picH = phone ? heroH * 0.4 : heroH * 0.7;
  const wordsY = bodyY + heroH * (phone ? 0.1 : 0.22);

  // The cards: four a row on Desktop, two on Tablet, one on Phone (two shown).
  const cols = at === 'desktop' ? 4 : at === 'tablet' ? 2 : 1;
  const rows = at === 'desktop' ? 1 : 2;
  const gap = Math.max(2, w * 0.025);
  const cardW = (w - pad * 2 - gap * (cols - 1)) / cols;
  const cardH = (cardsH - gap * (rows - 1)) / rows;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={3}
        className="fill-white stroke-slate-200"
        strokeWidth={0.75}
      />
      {/* The header: the site's name and its navigation (a menu button on a phone). */}
      <Line
        x={x + pad}
        y={y + headerH / 2 - line / 2}
        w={w * (phone ? 0.24 : 0.14)}
        h={line}
        className={accent}
      />
      {title && w > 120 && (
        <Label
          x={x + pad}
          y={y + headerH / 2}
          size={Math.min(9, headerH * 0.55)}
          weight={700}
          tone="strong"
        >
          {title}
        </Label>
      )}
      {phone ? (
        <path
          d={`M${x + w - pad - 8} ${y + headerH / 2 - 2.5} h8 M${x + w - pad - 8} ${y + headerH / 2} h8 M${x + w - pad - 8} ${y + headerH / 2 + 2.5} h8`}
          className="stroke-slate-400"
          strokeWidth={1}
        />
      ) : (
        [0, 1, 2].map((i) => (
          <Line
            key={i}
            x={x + w - pad - (3 - i) * w * 0.08}
            y={y + headerH / 2 - line / 2}
            w={w * 0.055}
            h={line}
            className="fill-slate-300"
          />
        ))
      )}
      <line
        x1={x}
        y1={bodyY}
        x2={x + w}
        y2={bodyY}
        className="stroke-slate-100"
        strokeWidth={0.75}
      />
      {/* The hero's words: a two-line heading, a line of lead and the button. */}
      <Line x={x + pad} y={wordsY} w={heroWords * 0.95} h={line * 1.9} className="fill-slate-700" />
      <Line
        x={x + pad}
        y={wordsY + line * 2.8}
        w={heroWords * 0.7}
        h={line * 1.9}
        className="fill-slate-700"
      />
      <Line
        x={x + pad}
        y={wordsY + line * 6}
        w={heroWords * 0.8}
        h={line}
        className="fill-slate-300"
      />
      <rect
        x={x + pad}
        y={wordsY + line * 8.2}
        width={Math.max(10, heroWords * 0.38)}
        height={line * 3}
        rx={line * 1.5}
        className={accent}
      />
      {/* The hero's picture. */}
      <rect x={picX} y={picY} width={picW} height={picH} rx={2.5} className="fill-brand-100" />
      <path
        d={`M${picX} ${picY + picH} L${picX + picW * 0.35} ${picY + picH * 0.45} L${picX + picW * 0.6} ${picY + picH * 0.72} L${picX + picW * 0.78} ${picY + picH * 0.55} L${picX + picW} ${picY + picH} Z`}
        className="fill-brand-300"
      />
      {/* The cards. */}
      {Array.from({ length: cols * rows }, (_, i) => {
        const cx = x + pad + (i % cols) * (cardW + gap);
        const cy = cardsY + Math.floor(i / cols) * (cardH + gap);
        return (
          <g key={i}>
            <rect
              x={cx}
              y={cy}
              width={cardW}
              height={cardH}
              rx={2}
              className="fill-slate-50 stroke-slate-200"
              strokeWidth={0.5}
            />
            <rect
              x={cx + 2}
              y={cy + 2}
              width={cardW - 4}
              height={cardH * 0.45}
              rx={1.5}
              className="fill-slate-200"
            />
            <Line
              x={cx + 2.5}
              y={cy + cardH * 0.62}
              w={cardW * 0.6}
              h={line}
              className="fill-slate-400"
            />
            <Line
              x={cx + 2.5}
              y={cy + cardH * 0.62 + line * 2}
              w={cardW * 0.4}
              h={line}
              className="fill-slate-300"
            />
          </g>
        );
      })}
      {/* The footer. */}
      <rect
        x={x + 0.5}
        y={y + h - footerH}
        width={w - 1}
        height={footerH - 0.5}
        className="fill-slate-100"
      />
      <Line
        x={x + pad}
        y={y + h - footerH / 2 - line / 2}
        w={w * 0.2}
        h={line}
        className="fill-slate-300"
      />
      {pick && (
        <rect
          x={parts[pick].x - 1.5}
          y={parts[pick].y - 1.5}
          width={parts[pick].w + 3}
          height={parts[pick].h + 3}
          rx={3}
          className={ghost ? 'fill-none stroke-brand-300' : 'fill-brand-500/5 stroke-brand-500'}
          strokeWidth={ghost ? 1 : 1.5}
          strokeDasharray={ghost ? '3 2' : undefined}
        />
      )}
    </g>
  );
}

/** The device each breakpoint opens on: Desktop, iPad Pro 11" and iPhone 17 (device-preview.md, keys 1 to 3). */
export const DEVICE_NAME: Record<Breakpoint, string> = {
  desktop: 'Desktop',
  tablet: 'iPad Pro 11"',
  phone: 'iPhone 17',
};

/** The label over a frame, as the canvas writes it: the route, then the device's name, no size. The frame being edited
 *  is in the brand colour. */
export function FrameLabel({
  x,
  y,
  route,
  at,
  active = false,
}: {
  x: number;
  y: number;
  route?: string;
  at: Breakpoint;
  active?: boolean;
}) {
  return (
    <Label x={x} y={y} size={8} weight={600} tone={active ? 'accent' : 'muted'}>
      {route ? `${route}  ·  ` : ''}
      {DEVICE_NAME[at]}
    </Label>
  );
}

/** A segmented control: Style's Corners and Motion. `active` is the chosen one. */
export function Segmented({
  x,
  y,
  w,
  h = 18,
  items,
  active,
  size = 8.5,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  items: string[];
  active: number;
  size?: number;
}) {
  const each = w / items.length;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} className="fill-slate-100" />
      <rect
        x={x + active * each + 1.5}
        y={y + 1.5}
        width={each - 3}
        height={h - 3}
        rx={(h - 3) / 2}
        className="fill-white stroke-slate-200"
        strokeWidth={0.5}
      />
      {items.map((item, i) => (
        <Label
          key={item}
          x={x + i * each + each / 2}
          y={y + h / 2 + 0.5}
          anchor="middle"
          size={size}
          weight={i === active ? 700 : 500}
          tone={i === active ? 'accent' : 'body'}
        >
          {item}
        </Label>
      ))}
    </g>
  );
}

/** The browser's address bar over a published page, with its padlock. */
export function AddressBar({
  x,
  y,
  w,
  address,
}: {
  x: number;
  y: number;
  w: number;
  address: string;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={16}
        rx={8}
        className="fill-slate-100 stroke-slate-200"
        strokeWidth={0.5}
      />
      <rect x={x + 8} y={y + 6.5} width={5} height={4} rx={0.8} className="fill-emerald-500" />
      <path
        d={`M${x + 9} ${y + 6.5} v-1 a1.5 1.5 0 0 1 3 0 v1`}
        className="fill-none stroke-emerald-500"
        strokeWidth={0.9}
      />
      <Label
        x={x + 18}
        y={y + 8.5}
        size={Math.min(8, (w - 24) / (address.length * 0.53))}
        weight={600}
        tone="body"
      >
        {address}
      </Label>
    </g>
  );
}
