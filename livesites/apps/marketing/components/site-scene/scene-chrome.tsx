// The site editor's chrome, drawn for the marketing scenes as livesites/docs/specs/004-interface-design/
// site-editor.md lays it out and as the editor draws it at 1440 wide: the Pages sidebar down the left with the menu
// card as its top row (scene-sidebar.tsx), the site toolbar over the frame and the corner card at the top right
// (scene-toolbar.tsx), the right panel joined to the corner card while it is open, and Undo and Redo, Style and Zoom
// as three cards at the bottom right. No tool palette, no tab strip, no bottom bar. One SVG stage (STAGE_W by
// STAGE_H) holding the editor at 1440 drawn at UI (1200 units across), so a scene scales to any width with nothing
// to reflow; light and dark through the page's appearance.

import type { CSSProperties, ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import type { Breakpoint } from '../site-mock/sites';
import { Glyph } from './scene-glyphs';
import { at, Card, GLYPH_INK, HAIRLINE, INK, LANE, PANEL, STAGE_H, STAGE_W, UI } from './scene-kit';
import { PagesSidebar } from './scene-sidebar';
import { CornerCard, SiteToolbar, type GalleryName } from './scene-toolbar';

/** The drop shadows and the canvas's dot grid every scene shares. */
function SceneDefs() {
  return (
    <defs>
      <pattern id="ss-dots" width="17" height="17" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r="0.9" className="fill-slate-300 dark:fill-slate-700" />
      </pattern>
      <filter id="ss-lift" x="-10%" y="-20%" width="120%" height="160%">
        <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#0f172a" floodOpacity="0.08" />
      </filter>
      <filter id="ss-side" x="-10%" y="-5%" width="120%" height="110%">
        <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.07" />
      </filter>
      <filter id="ss-frame" x="-5%" y="-5%" width="110%" height="110%">
        <feDropShadow dx="0" dy="4" stdDeviation="8" floodColor="#0f172a" floodOpacity="0.1" />
      </filter>
      <filter id="ss-pop" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="10" stdDeviation="14" floodColor="#0f172a" floodOpacity="0.18" />
      </filter>
    </defs>
  );
}

/** Undo and Redo, Style, Zoom: three cards at the bottom right, their right edge at `right`. */
function CornerTools({
  right,
  zoom,
  fromZoom,
  zoomAt,
}: {
  right: number;
  zoom: number;
  fromZoom?: number;
  zoomAt?: number;
}) {
  const y = STAGE_H - 13 - 38;
  const percent = (z: number) => `${Math.round((z / UI) * 100)}%`;
  const readout = (z: number, className?: string, style?: CSSProperties) => (
    <text
      x={60.5}
      y={capBandBaselineY(19, 12.5)}
      fontSize={12.5}
      fontWeight={550}
      textAnchor="middle"
      className={`${INK} ${className ?? ''}`}
      style={style}
    >
      {percent(z)}
    </text>
  );
  return (
    <g>
      <Card x={right - 284} y={y} w={73} h={38} r={11}>
        <Glyph name="undo" x={12} y={12.5} size={13} className={GLYPH_INK} />
        <line x1={36.5} x2={36.5} y1={0} y2={38} className={HAIRLINE} />
        <Glyph
          name="undo"
          x={48}
          y={12.5}
          size={13}
          flip
          className="text-slate-300 dark:text-slate-600"
        />
      </Card>
      <Card x={right - 204} y={y} w={77} h={38} r={11}>
        <Glyph name="palette" x={11} y={11.5} size={15} className={GLYPH_INK} />
        <text x={33} y={capBandBaselineY(19, 13)} fontSize={13} fontWeight={550} className={INK}>
          Style
        </text>
      </Card>
      <Card x={right - 121} y={y} w={121} h={38} r={11}>
        <Glyph name="minus" x={12} y={12.5} size={13} className={GLYPH_INK} />
        {fromZoom !== undefined && zoomAt !== undefined ? (
          <>
            {readout(fromZoom, 'ss-a ss-xout', at(zoomAt))}
            {readout(zoom, 'ss-a ss-fade', at(zoomAt))}
          </>
        ) : (
          readout(zoom)
        )}
        <Glyph name="plus" x={96} y={12.5} size={13} className={GLYPH_INK} />
      </Card>
    </g>
  );
}

/** The canvas and the chrome every scene shares; the scene's own frame goes in `children`. */
export function SceneChrome({
  siteName,
  children,
  pages,
  bp,
  from,
  zoom,
  fromZoom,
  right,
  publish,
  gallery,
  tools,
  over,
}: {
  siteName: string;
  /** The frame (and anything drawn over it). */
  children: ReactNode;
  /** The Pages sidebar's site map. */
  pages: ReactNode;
  /** The breakpoint shown; with `from`, the one the switch moves from at `from.at`. */
  bp: Breakpoint;
  from?: { bp: Breakpoint; at: number };
  /** The zoom the frame is drawn at in stage units, as the bottom-right readout says it at the editor's scale. */
  zoom: number;
  /** With `from`, the zoom the readout says before the switch. */
  fromZoom?: number;
  /** The right panel's contents, docked in the lane; with `appear`, it opens at that beat (a selection). */
  right?: { panel: ReactNode; appear?: number };
  /** Publish's own beat: a press, else drawn at rest. */
  publish?: { press: number };
  /** A gallery's flyout open: its button pressed in the bar. */
  gallery?: GalleryName;
  /** Tools open from the sidebar's foot: its button pressed. */
  tools?: boolean;
  /** Drawn over all the chrome: a flyout, a popover or a sheet. */
  over?: ReactNode;
}) {
  return (
    <>
      <SceneDefs />
      <rect width={STAGE_W} height={STAGE_H} className="fill-slate-50 dark:fill-slate-950" />
      <rect width={STAGE_W} height={STAGE_H} fill="url(#ss-dots)" />

      {children}

      <PagesSidebar siteName={siteName} tools={tools}>
        {pages}
      </PagesSidebar>
      <SiteToolbar bp={bp} from={from} gallery={gallery} />

      {/* Top right: the corner card on its own, or the right panel's top row while it is open. */}
      {right ? (
        <g
          className={right.appear === undefined ? undefined : 'ss-a ss-fade'}
          style={right.appear === undefined ? undefined : at(right.appear)}
        >
          <path
            d={`M${LANE.x + 16} -1 H${STAGE_W + 1} V${STAGE_H + 1} H${LANE.x} V15 Q${LANE.x} -1 ${LANE.x + 16} -1 Z`}
            className={PANEL}
            strokeWidth={1}
            filter="url(#ss-side)"
          />
          <CornerCard x={LANE.x} w={LANE.w} joined publish={publish} />
          <line
            x1={LANE.x + 12}
            x2={STAGE_W - 12}
            y1={LANE.row}
            y2={LANE.row}
            className={HAIRLINE}
          />
          <g transform={`translate(${LANE.x} ${LANE.row})`}>{right.panel}</g>
        </g>
      ) : null}
      {!right || right.appear !== undefined ? (
        <g
          className={right ? 'ss-a ss-xout' : undefined}
          style={right?.appear === undefined ? undefined : at(right.appear)}
        >
          <CornerCard x={STAGE_W - 10 - 240} w={240} publish={right ? undefined : publish} />
        </g>
      ) : null}

      {right?.appear !== undefined ? (
        <>
          <g className="ss-a ss-xout" style={at(right.appear)}>
            <CornerTools right={STAGE_W - 14} zoom={zoom} fromZoom={fromZoom} zoomAt={from?.at} />
          </g>
          <g className="ss-a ss-fade" style={at(right.appear)}>
            <CornerTools right={LANE.x - 14} zoom={zoom} />
          </g>
        </>
      ) : (
        <CornerTools
          right={right ? LANE.x - 14 : STAGE_W - 14}
          zoom={zoom}
          fromZoom={fromZoom}
          zoomAt={from?.at}
        />
      )}

      {over}
    </>
  );
}
