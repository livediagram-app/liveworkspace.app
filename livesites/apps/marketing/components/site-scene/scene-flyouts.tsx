// A section gallery's flyout as the scenes open it, drawn as the editor draws it at 1440 wide: under the toolbar
// (livesites/docs/specs/004-interface-design/site-editor.md "The category bar": its glyph, name and line, a search,
// its kinds down a rail with their counts, the open kind's layouts as cards two across, each a preview in the site's
// own Theme, and the footer saying where a press puts one), and the pointer. Tools with Ask AI is scene-ask.tsx.

import { capBandBaselineY } from '@liveworkspace/icons';
import type { SiteTheme } from '../site-mock/sites';
import { Glyph, type GlyphName } from './scene-glyphs';
import {
  at,
  BRAND_INK,
  BRAND_SOFT,
  FAINT,
  GLYPH_BRAND,
  GLYPH_INK,
  HAIRLINE,
  INK,
  MUTED,
  PANEL,
  SUBTLE,
} from './scene-kit';

/** The Content gallery's flyout, where the editor opens it under the bar at 1440. */
export const GALLERY = { x: 178, y: 61, w: 600, h: 553 };
const CARD = { x: 163, y: 122, w: 211, h: 172, gap: 7, preview: 113 };

const KINDS: { name: string; glyph: GlyphName }[] = [
  { name: 'Features', glyph: 'layers' },
  { name: 'Text', glyph: 'book' },
  { name: 'Gallery', glyph: 'image' },
  { name: 'Work', glyph: 'pen' },
  { name: 'Team', glyph: 'users' },
  { name: 'FAQ', glyph: 'comment' },
];

/** The Team kind's layouts, as its gallery lists them. */
export const TEAM_LAYOUTS = [
  { name: 'Portraits', blurb: ['Portraits in a grid with names', 'and roles.'] },
  { name: 'List', blurb: ['Names and roles in ruled rows,', 'small round portraits.'] },
  { name: 'Cards', blurb: ['Each person in a card, portrait', 'beside their words.'] },
  { name: 'Circles', blurb: ['Round portraits, names centred', 'underneath.'] },
];

/** A Team layout drawn small in the site's Theme, `w` by `h`: the preview a gallery card always shows. */
export function TeamPreview({
  layout,
  w,
  h,
  theme,
}: {
  layout: number;
  w: number;
  h: number;
  theme: SiteTheme;
}) {
  const r = Math.min(3, theme.radius / 2);
  const ink = theme.ink;
  const head = (
    <>
      <rect x={w / 2 - 18} y={10} width={36} height={2} rx={1} fill={theme.accent} />
      <text
        x={w / 2}
        y={27}
        fontSize={10}
        textAnchor="middle"
        fontFamily={theme.heading}
        fontWeight={theme.headingWeight}
        fill={ink}
      >
        The practice
      </text>
    </>
  );
  const name = (x: number, y: number, anchor?: 'middle') => (
    <g>
      <rect x={anchor ? x - 12 : x} y={y} width={24} height={2.4} rx={1.2} fill={ink} />
      <rect
        x={anchor ? x - 9 : x}
        y={y + 5}
        width={18}
        height={1.6}
        rx={0.8}
        fill={theme.muted}
        opacity={0.7}
      />
    </g>
  );
  const parts = [
    // Portraits: four across, a name and role under each.
    [0, 1, 2, 3].map((i) => {
      const cw = (w - 30 - 18) / 4;
      const x = 15 + i * (cw + 6);
      return (
        <g key={i}>
          <rect
            x={x}
            y={38}
            width={cw}
            height={cw * 1.15}
            rx={r}
            fill={theme.band}
            opacity={0.85 - i * 0.12}
          />
          {name(x, 38 + cw * 1.15 + 6)}
        </g>
      );
    }),
    // List: ruled rows, a small round portrait at each.
    [0, 1, 2, 3].map((i) => (
      <g key={i}>
        <line
          x1={15}
          x2={w - 15}
          y1={40 + i * 17}
          y2={40 + i * 17}
          stroke={theme.muted}
          strokeOpacity={0.3}
          strokeWidth={0.6}
        />
        <circle cx={22} cy={48.5 + i * 17} r={5} fill={theme.band} opacity={0.85 - i * 0.12} />
        {name(32, 46 + i * 17)}
        <rect
          x={w - 50}
          y={47 + i * 17}
          width={35}
          height={1.6}
          rx={0.8}
          fill={theme.muted}
          opacity={0.6}
        />
      </g>
    )),
    // Cards: two across, the portrait beside the words.
    [0, 1, 2, 3].map((i) => {
      const cw = (w - 36) / 2;
      const x = 15 + (i % 2) * (cw + 6);
      const y = 38 + Math.floor(i / 2) * 34;
      return (
        <g key={i}>
          <rect
            x={x}
            y={y}
            width={cw}
            height={29}
            rx={r}
            fill={theme.surface}
            stroke={theme.muted}
            strokeOpacity={0.25}
            strokeWidth={0.6}
          />
          <rect
            x={x + 4}
            y={y + 4}
            width={21}
            height={21}
            rx={r}
            fill={theme.band}
            opacity={0.85 - i * 0.12}
          />
          {name(x + 30, y + 9)}
        </g>
      );
    }),
    // Circles: round portraits, names centred under them.
    [0, 1, 2, 3].map((i) => {
      const cx = 15 + (w - 30) * ((i + 0.5) / 4);
      return (
        <g key={i}>
          <circle cx={cx} cy={56} r={15} fill={theme.band} opacity={0.85 - i * 0.12} />
          {name(cx, 78, 'middle')}
        </g>
      );
    }),
  ];
  return (
    <g>
      <rect width={w} height={h} rx={6} fill={theme.bg} />
      {head}
      {parts[layout]}
    </g>
  );
}

/**
 * The Content gallery's flyout with Team open on its rail: it opens at `open`, its cards rising in turn, and at
 * `point` the pointer rests on Portraits, ringing it, and the footer names it and where a press puts it.
 */
export function GalleryFlyout({
  theme,
  open,
  point,
}: {
  theme: SiteTheme;
  open: number;
  point: number;
}) {
  const { x, y, w, h } = GALLERY;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="ss-a ss-fade" style={at(open)}>
        <rect
          width={w}
          height={h}
          rx={13}
          className={PANEL}
          strokeWidth={1}
          filter="url(#ss-pop)"
        />
        <rect
          x={13}
          y={13}
          width={30}
          height={30}
          rx={8}
          className="fill-brand-50 stroke-brand-200 dark:fill-brand-400/10 dark:stroke-brand-400/30"
          strokeWidth={1}
        />
        <Glyph name="layers" x={20.5} y={20.5} size={15} className={GLYPH_BRAND} />
        <text x={55} y={24} fontSize={12.5} fontWeight={700} className={INK}>
          Content
        </text>
        <text x={55} y={39} fontSize={10.5} className={SUBTLE}>
          What you do and show: features, words, pictures, work, people, answers.
        </text>
        <line x1={0} x2={w} y1={53} y2={53} className={HAIRLINE} />
        <rect
          x={10.5}
          y={62.5}
          width={w - 21}
          height={21}
          rx={5}
          strokeWidth={1.2}
          className="fill-white stroke-brand-500 dark:fill-slate-950 dark:stroke-brand-400"
        />
        <text x={19} y={capBandBaselineY(73, 10.5)} fontSize={10.5} className={MUTED}>
          Search sections…
        </text>
        <line x1={0} x2={w} y1={92} y2={92} className={HAIRLINE} />

        {/* The kinds down the rail, each with how many layouts it has; Team open. */}
        {KINDS.map((k, i) => {
          const on = k.name === 'Team';
          const cy = 112 + i * 31.7;
          return (
            <g key={k.name}>
              {on ? (
                <>
                  <rect x={5} y={cy - 14} width={146} height={28} rx={7} className={BRAND_SOFT} />
                  <rect
                    x={1}
                    y={cy - 10}
                    width={2.5}
                    height={20}
                    rx={1.25}
                    className="fill-brand-600 dark:fill-brand-400"
                  />
                </>
              ) : null}
              <Glyph name={k.glyph} x={14} y={cy - 6.75} className={on ? GLYPH_BRAND : GLYPH_INK} />
              <text
                x={35}
                y={capBandBaselineY(cy, 12)}
                fontSize={12}
                fontWeight={on ? 600 : 500}
                className={on ? BRAND_INK : INK}
              >
                {k.name}
              </text>
              <rect x={127} y={cy - 7.5} width={16} height={15} rx={4} className={FAINT} />
              <text
                x={135}
                y={capBandBaselineY(cy, 9.5)}
                fontSize={9.5}
                fontWeight={600}
                textAnchor="middle"
                className={SUBTLE}
              >
                6
              </text>
            </g>
          );
        })}
        <line x1={157} x2={157} y1={92} y2={496} className={HAIRLINE} />

        <text
          x={CARD.x + 4}
          y={capBandBaselineY(107, 12)}
          fontSize={12}
          fontWeight={650}
          className={INK}
        >
          Team
          <tspan dx={6} fontSize={10} fontWeight={600} className={SUBTLE}>
            6
          </tspan>
        </text>
        <svg x={CARD.x - 4} y={115} width={w - CARD.x + 2} height={381}>
          {TEAM_LAYOUTS.map((l, i) => {
            const cx = 4 + (i % 2) * (CARD.w + CARD.gap);
            const cy = 7 + Math.floor(i / 2) * (CARD.h + CARD.gap);
            return (
              <g key={l.name} transform={`translate(${cx} ${cy})`}>
                <g className="ss-a ss-rise" style={at(open + 0.15 + i * 0.08)}>
                  <rect
                    x={0.5}
                    y={0.5}
                    width={CARD.w}
                    height={CARD.h}
                    rx={10}
                    className={PANEL}
                    strokeWidth={1}
                  />
                  <g transform="translate(5 5)">
                    <TeamPreview layout={i} w={CARD.w - 10} h={CARD.preview} theme={theme} />
                  </g>
                  <text x={9} y={135} fontSize={11.5} fontWeight={650} className={INK}>
                    {l.name}
                  </text>
                  {l.blurb.map((b, j) => (
                    <text key={b} x={9} y={150 + j * 13} fontSize={10} className={SUBTLE}>
                      {b}
                    </text>
                  ))}
                  {i === 0 ? (
                    <g className="ss-a ss-fade" style={at(point)}>
                      <rect
                        x={0.5}
                        y={0.5}
                        width={CARD.w}
                        height={CARD.h}
                        rx={10}
                        fill="none"
                        strokeWidth={1.5}
                        className="stroke-brand-500 dark:stroke-brand-400"
                      />
                      <Pointer x={CARD.w * 0.62} y={CARD.preview * 0.55} />
                    </g>
                  ) : null}
                </g>
              </g>
            );
          })}
        </svg>
        <line x1={0} x2={w} y1={496} y2={496} className={HAIRLINE} />
        <rect
          x={0.5}
          y={496.5}
          width={w - 1}
          height={h - 497}
          rx={0}
          className="fill-slate-50 dark:fill-slate-800/40"
        />
        <text
          x={14}
          y={capBandBaselineY(525, 10.5)}
          fontSize={10.5}
          className={`${SUBTLE} ss-a ss-xout`}
          style={at(point)}
        >
          Click one to add it, or drag it onto the page.
        </text>
        <text
          x={14}
          y={capBandBaselineY(525, 10.5)}
          fontSize={10.5}
          className={`${SUBTLE} ss-a ss-fade`}
          style={at(point)}
        >
          {`${TEAM_LAYOUTS[0]!.blurb.join(' ')} Click to add it after Call to Action, or drag it onto the page.`}
        </text>
      </g>
    </g>
  );
}

/** The pointer, as the person's own arrow. */
export function Pointer({ x, y }: { x: number; y: number }) {
  return (
    <path
      transform={`translate(${x} ${y})`}
      d="M0 0 L0 15 L4 11.4 L6.8 17.4 L9.2 16.3 L6.5 10.5 L11.8 10.2 Z"
      fill="#0f172a"
      stroke="#ffffff"
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
  );
}
