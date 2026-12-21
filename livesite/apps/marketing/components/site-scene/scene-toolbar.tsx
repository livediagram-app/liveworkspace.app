// The site toolbar and the corner card, drawn for the marketing scenes as the editor draws them at 1440 wide
// (livesite/docs/specs/004-interface-design/site-editor.md "The chrome", "The category bar", "Joined to the
// corners"): the device selector at the bar's far left (its device's glyph and name, no size, and a caret), the five
// galleries' first four by name and More Categories, then Describe's wand alone and Preview Dark; at the top right,
// who is here, Publish, Share and the account, a card of its own, or the right panel's top row while it is open, its
// controls then glyphs alone.

import type { CSSProperties } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { DEVICE_NAME, type Breakpoint } from '../site-mock/sites';
import { DEVICE_GLYPH, Glyph, type GlyphName } from './scene-glyphs';
import {
  at,
  Avatar,
  BRAND,
  BRAND_INK,
  BRAND_SOFT,
  Card,
  GLYPH_BRAND,
  GLYPH_INK,
  HAIRLINE,
  INK,
} from './scene-kit';

export type GalleryName = 'Heroes' | 'Content' | 'Proof' | 'Conversion' | 'More Categories';

/** The bar's galleries, each at its place along the bar as the editor sets it at 1440. */
const GALLERIES: { name: GalleryName; glyph: GlyphName; x: number }[] = [
  { name: 'Heroes', glyph: 'sparkles', x: 115 },
  { name: 'Content', glyph: 'layers', x: 197 },
  { name: 'Proof', glyph: 'quote', x: 284 },
  { name: 'Conversion', glyph: 'arrowRight', x: 355 },
  { name: 'More Categories', glyph: 'ellipsis', x: 464 },
];

const TOOLBAR = { x: 242, y: 10, w: 678, h: 43 };
const MID = TOOLBAR.h / 2;
const textWidth = (s: string, size: number) => s.length * size * 0.54;

/** Who is here in every scene, then the account's own avatar. */
export const PEOPLE = {
  priya: { initials: 'PK', color: '#b45309', name: 'Priya' },
  sam: { initials: 'SO', color: '#7c3aed', name: 'Sam' },
  you: { initials: 'AL', color: '#0f766e', name: 'You' },
} as const;

/**
 * The site toolbar: the device selector at its far left on the brand tint, the galleries, More Categories, then
 * Describe and Preview Dark. With `from`, the selector starts on that breakpoint's device and turns to `bp`'s at
 * `from.at` (a pick, or the press of 1, 2 or 3). `gallery` shows that gallery pressed, as while its flyout is open.
 */
export function SiteToolbar({
  bp,
  from,
  gallery,
}: {
  bp: Breakpoint;
  from?: { bp: Breakpoint; at: number };
  gallery?: GalleryName;
}) {
  const device = (b: Breakpoint, className?: string, style?: CSSProperties) => (
    <g key={`${b}-${className ?? ''}`} className={className} style={style}>
      <Glyph name={DEVICE_GLYPH[b]} x={13} y={MID - 6.75} className={GLYPH_BRAND} />
      <text
        x={32}
        y={capBandBaselineY(MID, 12.5)}
        fontSize={12.5}
        fontWeight={600}
        className={BRAND_INK}
      >
        {DEVICE_NAME[b]}
      </text>
    </g>
  );
  // The selector is as wide as its longest name, and the rest of the bar moves along with it.
  const names = [bp, ...(from ? [from.bp] : [])].map((b) => textWidth(DEVICE_NAME[b], 12.5));
  const chipW = 32 + Math.max(...names) + 24;
  const shift = Math.max(0, chipW - 96);
  return (
    <Card x={TOOLBAR.x} y={TOOLBAR.y} w={TOOLBAR.w + shift} h={TOOLBAR.h}>
      <rect x={5} y={6.5} width={Math.max(96, chipW)} height={30} rx={9} className={BRAND_SOFT} />
      {from ? (
        <>
          {device(from.bp, 'ss-a ss-xout', at(from.at))}
          {device(bp, 'ss-a ss-fade', at(from.at))}
        </>
      ) : (
        device(bp)
      )}
      <Glyph name="chevronDown" x={84 + shift} y={MID - 5.5} size={11} className={GLYPH_BRAND} />
      <line x1={106 + shift} x2={106 + shift} y1={MID - 10} y2={MID + 10} className={HAIRLINE} />
      {GALLERIES.map((g) => {
        const on = g.name === gallery;
        const w = 19 + textWidth(g.name, 12.5) + 16;
        return (
          <g key={g.name} transform={`translate(${g.x + shift} 0)`}>
            {on ? (
              <>
                <rect x={-8} y={6.5} width={w} height={30} rx={9} className={BRAND_SOFT} />
                <rect
                  x={4}
                  y={34.5}
                  width={w - 24}
                  height={2}
                  rx={1}
                  className="fill-brand-600 dark:fill-brand-400"
                />
              </>
            ) : null}
            <Glyph name={g.glyph} x={0} y={MID - 6.75} className={on ? GLYPH_BRAND : GLYPH_INK} />
            <text
              x={19}
              y={capBandBaselineY(MID, 12.5)}
              fontSize={12.5}
              fontWeight={on ? 600 : 500}
              className={on ? BRAND_INK : INK}
            >
              {g.name}
            </text>
          </g>
        );
      })}
      <line x1={597 + shift} x2={597 + shift} y1={MID - 10} y2={MID + 10} className={HAIRLINE} />
      <Glyph name="wand" x={611 + shift} y={MID - 7} size={14} className={GLYPH_INK} />
      <Glyph name="sunMoon" x={649 + shift} y={MID - 7} size={14} className={GLYPH_INK} />
    </Card>
  );
}

/**
 * The corner card: who is here, Publish, Share and the account. On its own it is a card, Publish and Share named;
 * `joined`, it is the right panel's top row, `w` wide, its controls glyphs alone. `publish` presses Publish at its
 * beat.
 */
export function CornerCard({
  x,
  w,
  joined,
  publish,
}: {
  x: number;
  w: number;
  joined?: boolean;
  publish?: { press: number };
}) {
  const mid = joined ? 31.5 : 21.5;
  const press = publish
    ? { className: 'ss-a ss-press', style: at(publish.press) }
    : { className: undefined, style: undefined };
  const people = (
    <>
      <Avatar x={22} y={mid} initials={PEOPLE.priya.initials} color={PEOPLE.priya.color} />
      <Avatar x={40} y={mid} initials={PEOPLE.sam.initials} color={PEOPLE.sam.color} />
    </>
  );
  if (joined)
    return (
      <g transform={`translate(${x} 0)`}>
        {people}
        <g {...press}>
          <rect x={124} y={mid - 17} width={34} height={34} rx={9} className={BRAND} />
          <Glyph name="globe" x={134} y={mid - 7} size={14} className="text-white" />
        </g>
        <Glyph name="share" x={172} y={mid - 7} size={14} className={GLYPH_INK} />
        <Avatar x={w - 28} y={mid} initials={PEOPLE.you.initials} color={PEOPLE.you.color} />
      </g>
    );
  return (
    <Card x={x} y={10} w={w}>
      {people}
      <g {...press}>
        <rect x={63} y={5} width={79} height={33} rx={9} className={BRAND} />
        <Glyph name="globe" x={73} y={mid - 6.75} className="text-white" />
        <text
          x={92}
          y={capBandBaselineY(mid, 12.5)}
          fontSize={12.5}
          fontWeight={600}
          fill="#ffffff"
        >
          Publish
        </text>
      </g>
      <Glyph name="share" x={154} y={mid - 6.75} className={GLYPH_INK} />
      <text
        x={173}
        y={capBandBaselineY(mid, 12.5)}
        fontSize={12.5}
        fontWeight={500}
        className={INK}
      >
        Share
      </text>
      <Avatar x={w - 19} y={mid} initials={PEOPLE.you.initials} color={PEOPLE.you.color} />
    </Card>
  );
}
