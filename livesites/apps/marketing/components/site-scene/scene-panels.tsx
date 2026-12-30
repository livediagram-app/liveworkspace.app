// The right panel's two looks the scenes show, drawn as the editor draws them at 1440 wide
// (livesites/docs/specs/004-interface-design/site-editor.md "Right panel", "Style"): Design, while something is
// selected (its title and the Help and close pill, the Editing line, then the field kit: words in a box, the text
// style drawn in its own face, alignment as glyph segments, colour as the site's swatches with Auto first, and
// Visibility's switch), and Style (scene-style.tsx). Each is drawn in the panel's own coordinates, under the corner
// card's row, LANE.w wide.

import type { ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { BREAKPOINT_LABEL, type Breakpoint, type SiteTheme } from '../site-mock/sites';
import { DEVICE_GLYPH, Glyph } from './scene-glyphs';
import {
  at,
  BRAND_INK,
  BRAND_LINE,
  FAINT,
  FIELD,
  GLYPH_INK,
  GLYPH_MUTED,
  HAIRLINE,
  HelpClose,
  INK,
  LANE,
  MUTED,
  SUBTLE,
} from './scene-kit';

const W = LANE.w;
/** A field's left and right edges in the panel. */
const L = 14;
const R = W - 14;

/** A right panel's head: its title, anything beside it (Shuffle), and the Help and close pill. */
export function PanelHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <g>
      <text x={L} y={capBandBaselineY(24, 13.5)} fontSize={13.5} fontWeight={650} className={INK}>
        {title}
      </text>
      {children}
      <HelpClose x={W - 83} y={6} />
    </g>
  );
}

/** A field's label row: its name on the left, what it is set to on the right. */
function Label({ y, label, value }: { y: number; label: string; value?: string }) {
  return (
    <g>
      <text x={L} y={capBandBaselineY(y, 11)} fontSize={11} fontWeight={550} className={SUBTLE}>
        {label}
      </text>
      {value ? (
        <text
          x={R}
          y={capBandBaselineY(y, 11)}
          fontSize={11}
          fontWeight={550}
          textAnchor="end"
          className={INK}
        >
          {value}
        </text>
      ) : null}
    </g>
  );
}

/** A group's name over its fields ("Content", "Colour"). */
function Group({ y, label }: { y: number; label: string }) {
  return (
    <text x={L} y={capBandBaselineY(y, 11.5)} fontSize={11.5} fontWeight={650} className={SUBTLE}>
      {label}
    </text>
  );
}

/**
 * The Editing line: the breakpoint the device shown falls in as a small chip with its glyph, then what an edit there
 * does. With `own`, at its beat the line gains the dot, what the selection has of its own and Reset to Desktop.
 */
function EditingLine({
  bp,
  y,
  own,
}: {
  bp: Breakpoint;
  y: number;
  own?: { words: string; at: number };
}) {
  const name = BREAKPOINT_LABEL[bp];
  const chipW = 28 + name.length * 6.4;
  const line = bp === 'desktop' ? 'The base for every size.' : 'Changes here override Desktop.';
  return (
    <g transform={`translate(0 ${y})`}>
      <rect x={L} y={-10} width={chipW} height={20} rx={6} className={FAINT} />
      <Glyph name={DEVICE_GLYPH[bp]} x={L + 6} y={-5.5} size={11} className={GLYPH_INK} />
      <text
        x={L + 21}
        y={capBandBaselineY(0, 10.5)}
        fontSize={10.5}
        fontWeight={650}
        className={INK}
      >
        {name}
      </text>
      <text
        x={L + chipW + 7}
        y={capBandBaselineY(0, 10.5)}
        fontSize={10.5}
        className={`${SUBTLE} ${own ? 'ss-a ss-xout' : ''}`}
        style={own ? at(own.at) : undefined}
      >
        {line}
      </text>
      {own ? (
        <g className="ss-a ss-fade" style={at(own.at)}>
          <circle
            cx={L + chipW + 9}
            cy={0}
            r={2.6}
            className="fill-brand-600 dark:fill-brand-400"
          />
          {/* The words take what room is left, wrapping as the editor's do beside Reset to Desktop. */}
          {own.words.split(' ').map((word, i, all) => (
            <text
              key={word}
              x={L + chipW + 16}
              y={capBandBaselineY(all.length > 1 ? (i === 0 ? -6 : 6.5) : 0, 10.5)}
              fontSize={10.5}
              className={SUBTLE}
            >
              {word}
            </text>
          ))}
          <text
            x={R}
            y={capBandBaselineY(0, 10.5)}
            fontSize={10.5}
            fontWeight={650}
            textAnchor="end"
            className={BRAND_INK}
          >
            Reset to Desktop
          </text>
        </g>
      ) : null}
    </g>
  );
}

/**
 * Design, for a heading: its words, its text style (drawn in the site's heading face, with how many places use it),
 * its alignment, its colour and whether it shows here. With `override`, at its beat the heading is centred at the
 * breakpoint shown: the segment slides from Left to Centre, Align's label row gains its dot and Reset, and the
 * Editing line says what the heading now has of its own.
 */
export function DesignPanel({
  title,
  bp,
  words,
  theme,
  override,
}: {
  title: string;
  bp: Breakpoint;
  words: string;
  theme: SiteTheme;
  override?: number;
}) {
  const seg = (R - L - 4) / 3;
  const swatches = [theme.bg, theme.surface, theme.ink, theme.muted, theme.accent, theme.accentInk];
  return (
    <g>
      <PanelHead title={title} />
      <line x1={0} x2={W} y1={48} y2={48} className={HAIRLINE} />
      <EditingLine
        bp={bp}
        y={65}
        own={override === undefined ? undefined : { words: 'Own alignment.', at: override }}
      />
      <line x1={0} x2={W} y1={83} y2={83} className={HAIRLINE} />

      <Group y={102} label="Content" />
      <Label y={125} label="Text" />
      <rect
        x={L + 0.5}
        y={137.5}
        width={R - L - 1}
        height={60}
        rx={8}
        className={FIELD}
        strokeWidth={1}
      />
      <text x={L + 10} y={157} fontSize={11.5} className={INK}>
        {words}
      </text>
      <Label y={222} label="Style" />
      <rect
        x={L + 0.5}
        y={235.5}
        width={R - L - 1}
        height={33}
        rx={8}
        className={FIELD}
        strokeWidth={1}
      />
      <text
        x={L + 10}
        y={capBandBaselineY(252, 14)}
        fontSize={14}
        fontFamily={theme.heading}
        fontWeight={theme.headingWeight}
        className={INK}
      >
        Display
      </text>
      <Glyph name="chevronDown" x={R - 22} y={246.5} size={11} className={GLYPH_MUTED} />
      <text x={L} y={capBandBaselineY(281, 10)} fontSize={10} className={MUTED}>
        Used in 4 places. Style changes them all.
      </text>

      {/* Align: its label row (the dot and Reset once it is Phone's own), then three glyph segments. */}
      <text x={L} y={capBandBaselineY(308, 11)} fontSize={11} fontWeight={550} className={SUBTLE}>
        Align
      </text>
      {override === undefined ? (
        <text
          x={R}
          y={capBandBaselineY(308, 11)}
          fontSize={11}
          fontWeight={550}
          textAnchor="end"
          className={INK}
        >
          Left
        </text>
      ) : (
        <>
          <circle
            cx={L + 36}
            cy={308}
            r={2.6}
            className="ss-a ss-pop fill-brand-600 dark:fill-brand-400"
            style={at(override)}
          />
          <g className="ss-a ss-xout" style={at(override)}>
            <text
              x={R}
              y={capBandBaselineY(308, 11)}
              fontSize={11}
              fontWeight={550}
              textAnchor="end"
              className={INK}
            >
              Left
            </text>
          </g>
          <g className="ss-a ss-fade" style={at(override)}>
            <text
              x={R - 46}
              y={capBandBaselineY(308, 11)}
              fontSize={11}
              fontWeight={650}
              textAnchor="end"
              className={BRAND_INK}
            >
              Reset
            </text>
            <text
              x={R}
              y={capBandBaselineY(308, 11)}
              fontSize={11}
              fontWeight={550}
              textAnchor="end"
              className={INK}
            >
              Centre
            </text>
          </g>
        </>
      )}
      <rect x={L} y={321} width={R - L} height={28} rx={8} className={FAINT} />
      {(override === undefined ? [0] : [0, 1]).map((i) => (
        <rect
          key={i}
          x={L + 2 + i * seg}
          y={323}
          width={seg}
          height={24}
          rx={6.5}
          className={`fill-white dark:fill-slate-700 ${override === undefined ? '' : i === 0 ? 'ss-a ss-xout' : 'ss-a ss-fade'}`}
          style={override === undefined ? undefined : at(override)}
          filter="url(#ss-lift)"
        />
      ))}
      {(['alignStart', 'alignCentre', 'alignEnd'] as const).map((g, i) => (
        <Glyph
          key={g}
          name={g}
          x={L + 2 + i * seg + seg / 2 - 6}
          y={329}
          size={12}
          className={GLYPH_INK}
        />
      ))}
      <line x1={0} x2={W} y1={366} y2={366} className={HAIRLINE} />

      <Group y={385} label="Colour" />
      <Label y={406} label="Text" value="Auto" />
      <g transform="translate(0 430)">
        <circle cx={L + 12} cy={0} r={14.5} fill="none" strokeWidth={1.5} className={BRAND_LINE} />
        <circle cx={L + 12} cy={0} r={11} className={FIELD} strokeWidth={1} />
        <line
          x1={L + 5}
          x2={L + 19}
          y1={7}
          y2={-7}
          strokeWidth={1.2}
          className="stroke-slate-400"
        />
        {swatches.map((c, i) => (
          <circle
            key={i}
            cx={L + 12 + (i + 1) * 33}
            cy={0}
            r={11}
            fill={c}
            className="stroke-slate-900/10 dark:stroke-white/15"
            strokeWidth={1}
          />
        ))}
      </g>
      <line x1={0} x2={W} y1={459} y2={459} className={HAIRLINE} />
      <Group y={478} label="Visibility" />
      <text x={L} y={capBandBaselineY(508, 11.5)} fontSize={11.5} className={INK}>
        {`Show at ${BREAKPOINT_LABEL[bp]}`}
      </text>
      <rect
        x={R - 36}
        y={497}
        width={36}
        height={22}
        rx={11}
        className="fill-brand-500 dark:fill-brand-400"
      />
      <circle cx={R - 11} cy={508} r={8.5} fill="#ffffff" />
    </g>
  );
}
