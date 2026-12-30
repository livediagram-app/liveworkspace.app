// The Pages sidebar, drawn for the marketing scenes as the editor draws it at 1440 wide
// (livesites/docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the menu card as its first row (the
// brand mark, the site's name and the menu), "Pages" with its count, the site map's quiet one-line rows (a chevron,
// the page's glyph, its title and its address's last part, or an eye struck through for a page the header leaves
// out), Add Page and Collapse Pages pinned at its foot, and the editor's own controls spread evenly under them.

import type { ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { BrandMark } from '@livesites/ui';
import type { ExampleSite } from '../site-mock/sites';
import { Glyph, type GlyphName } from './scene-glyphs';
import {
  at,
  BRAND_SOFT,
  FIELD,
  GLYPH_BRAND,
  GLYPH_INK,
  GLYPH_MUTED,
  HAIRLINE,
  INK,
  MUTED,
  PANEL,
  SIDEBAR,
  STAGE_H,
} from './scene-kit';

const W = SIDEBAR.w;
const ROW = { top: 106, pitch: 27.5, h: 25 };
const FOOT: GlyphName[] = ['briefcase', 'sliders', 'smile', 'bell', 'monitor'];

const isCollection = (route: string) => route.endsWith('/*');
const parentOf = (route: string) => route.slice(0, route.lastIndexOf('/')) || '/';
/** The address's last part, as a row shows it: "/" on Home, "/journal/*" for a collection's page per entry. */
const routeTail = (route: string) => {
  if (route === '/') return '/';
  if (isCollection(route)) return `/${route.split('/').filter(Boolean).slice(-2).join('/')}`;
  return `/${route.split('/').filter(Boolean).pop()}`;
};

/**
 * The site map by route: Home with its house, then each page, one nested under the page whose route is its parent
 * path with a hairline guide down from it. The current page (`active`) sits on the brand tint with its More in place
 * of its address. `appear` brings one page's row in at a beat (a page made by connecting content).
 */
export function SiteMap({
  site,
  active = 0,
  appear,
}: {
  site: ExampleSite;
  active?: number;
  appear?: { route: string; at: number };
}) {
  const routes = new Set(site.routes.map((r) => r.route));
  return (
    <g>
      <text x={10} y={capBandBaselineY(81, 13)} fontSize={13} fontWeight={650} className={INK}>
        Pages
        <tspan dx={6} fontWeight={500} className={MUTED}>
          {site.routes.length}
        </tspan>
      </text>
      {site.routes.map((r, i) => {
        const nested =
          r.route !== '/' && parentOf(r.route) !== '/' && routes.has(parentOf(r.route));
        const indent = nested ? 14 : 0;
        const on = i === active;
        const collection = isCollection(r.route);
        const hidden = i > 0 && !collection && !site.nav.includes(r.title);
        const mid = ROW.h / 2;
        const glyph: GlyphName = i === 0 ? 'house' : collection ? 'database' : 'page';
        const rise = appear?.route === r.route;
        return (
          <g
            key={r.route}
            transform={`translate(6 ${ROW.top + i * ROW.pitch})`}
            className={rise ? 'ss-a ss-fade' : undefined}
            style={rise ? at(appear.at) : undefined}
          >
            {on ? <rect width={W - 12} height={ROW.h} rx={7} className={BRAND_SOFT} /> : null}
            {nested ? (
              <line x1={24} x2={24} y1={-ROW.pitch + ROW.h} y2={ROW.h} className={HAIRLINE} />
            ) : null}
            <Glyph
              name="chevronRight"
              x={4 + indent}
              y={mid - 4.5}
              size={9}
              className={GLYPH_MUTED}
            />
            <Glyph
              name={glyph}
              x={18 + indent}
              y={mid - 6.5}
              size={13}
              className={on ? GLYPH_BRAND : GLYPH_MUTED}
            />
            <text
              x={37 + indent}
              y={capBandBaselineY(mid, 12.5)}
              fontSize={12.5}
              fontWeight={on ? 650 : 500}
              className={on ? 'fill-brand-950 dark:fill-brand-50' : hidden ? MUTED : INK}
            >
              {r.title}
            </text>
            {on ? (
              <Glyph name="ellipsis" x={W - 37} y={mid - 6.5} size={13} className={GLYPH_INK} />
            ) : hidden ? (
              <Glyph name="eyeOff" x={W - 33} y={mid - 6} size={12} className={GLYPH_MUTED} />
            ) : (
              <text
                x={W - 20}
                y={capBandBaselineY(mid, 11)}
                fontSize={11}
                textAnchor="end"
                className={MUTED}
              >
                {routeTail(r.route)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** The Pages sidebar's frame: the menu card as its top row, then `children` (the site map), then its foot. */
export function PagesSidebar({
  siteName,
  tools,
  children,
}: {
  siteName: string;
  /** Tools open from the foot: its button pressed. */
  tools?: boolean;
  children: ReactNode;
}) {
  const foot = STAGE_H - 84;
  return (
    <g>
      <path
        d={`M-1 -1 H${W - 16} Q${W} -1 ${W} 15 V${STAGE_H + 1} H-1 Z`}
        className={PANEL}
        strokeWidth={1}
        filter="url(#ss-side)"
      />
      {/* The menu card, its first row: the brand, the site's name and the menu. */}
      <svg x={14} y={19} width={25} height={25} overflow="visible">
        <BrandMark />
      </svg>
      <text
        x={46}
        y={capBandBaselineY(31.5, 14.5)}
        fontSize={14.5}
        fontWeight={650}
        className={INK}
      >
        {siteName}
      </text>
      <g className={GLYPH_INK} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
        {[-4.5, 0, 4.5].map((dy) => (
          <line key={dy} x1={W - 37} x2={W - 24} y1={31.5 + dy} y2={31.5 + dy} />
        ))}
      </g>
      <line x1={14} x2={W - 12} y1={SIDEBAR.row} y2={SIDEBAR.row} className={HAIRLINE} />
      {children}
      {/* Its foot: Add Page and Collapse Pages pinned under the list, then the editor's own controls. */}
      <g transform={`translate(0 ${foot})`}>
        <rect x={10.5} y={0.5} width={167} height={30} rx={8} className={FIELD} strokeWidth={1} />
        <Glyph name="plus" x={58} y={9} size={12} className={GLYPH_INK} />
        <text x={75} y={capBandBaselineY(15.5, 13)} fontSize={13} fontWeight={500} className={INK}>
          Add Page
        </text>
        <rect x={185.5} y={0.5} width={30} height={30} rx={8} className={FIELD} strokeWidth={1} />
        <Glyph name="collapse" x={194} y={9} size={13} className={GLYPH_INK} />
      </g>
      <line x1={0} x2={W} y1={STAGE_H - 41} y2={STAGE_H - 41} className={HAIRLINE} />
      {FOOT.map((name, i) => {
        const cx = 23 + (i * (W - 46)) / (FOOT.length - 1);
        const on = tools && i === 0;
        return (
          <g key={name}>
            {on ? (
              <rect
                x={cx - 13}
                y={STAGE_H - 34}
                width={26}
                height={26}
                rx={7}
                className={BRAND_SOFT}
              />
            ) : null}
            <Glyph
              name={name}
              x={cx - 6.5}
              y={STAGE_H - 27.5}
              size={13}
              className={on ? GLYPH_BRAND : GLYPH_MUTED}
            />
          </g>
        );
      })}
    </g>
  );
}
