// Style in the right panel, drawn as the editor draws it at 1440 wide (livesites/docs/specs/004-interface-design/
// site-editor.md "Style"): Shuffle in its header, the presets as live pictures of this site, Keep While Shuffling, and
// Fine Tune's rows, in the panel's own coordinates under the corner card's row, LANE.w wide.

import type { ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { ARCHITECTS, SOFTWARE, type SiteTheme } from '../site-mock/sites';
import { Glyph } from './scene-glyphs';
import {
  at,
  BRAND_INK,
  BRAND_LINE,
  FIELD,
  GLYPH_INK,
  GLYPH_MUTED,
  HAIRLINE,
  INK,
  LANE,
  MUTED,
  SUBTLE,
} from './scene-kit';
import { PanelHead } from './scene-panels';

const W = LANE.w;
const L = 14;
const R = W - 14;

/** A preset's live picture: this site's home page drawn small in that preset's type, palette and shape. */
function PresetPicture({
  x,
  y,
  w,
  h,
  theme,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  theme: SiteTheme;
}) {
  const r = Math.min(4, theme.radius / 2);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={w}
        height={h}
        rx={7}
        fill={theme.bg}
        className="stroke-slate-200 dark:stroke-slate-700"
        strokeWidth={1}
      />
      <rect x={w / 2 - 14} y={5} width={28} height={2.4} rx={1.2} fill={theme.ink} opacity={0.8} />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={w / 2 - 17 + i * 9}
          y={10}
          width={6}
          height={1.4}
          rx={0.7}
          fill={theme.muted}
          opacity={0.7}
        />
      ))}
      {['Slow bread', 'for quick', 'mornings.'].map((t, i) => (
        <text
          key={t}
          x={7}
          y={27 + i * 9.5}
          fontSize={9.5}
          fontFamily={theme.heading}
          fontWeight={theme.headingWeight}
          fill={theme.ink}
        >
          {t}
        </text>
      ))}
      <rect x={7} y={52} width={36} height={1.6} rx={0.8} fill={theme.muted} opacity={0.6} />
      <rect x={7} y={56} width={18} height={5.5} rx={r} fill={theme.accent} />
      <rect x={w - 46} y={17} width={39} height={h - 22} rx={r} fill={theme.band} />
      <circle cx={w - 26.5} cy={17 + (h - 22) / 2} r={11} fill={theme.surface} />
      <circle cx={w - 29} cy={17 + (h - 22) / 2 - 1} r={4.5} fill={theme.accent} />
    </g>
  );
}

/** Fine Tune's rows, each a picture of the site's own setting, its name and what it is now. */
function fineTune(t: SiteTheme): { name: string; line: string; picture: ReactNode }[] {
  return [
    {
      name: 'Type',
      line: `${t.name} pairing`,
      picture: (
        <text
          x={17}
          y={capBandBaselineY(17, 15)}
          fontSize={15}
          textAnchor="middle"
          fontFamily={t.heading}
          fontWeight={t.headingWeight}
          className={INK}
        >
          Aa
        </text>
      ),
    },
    {
      name: 'Colours',
      line: `Accent ${t.accent.toUpperCase()}`,
      picture: (
        <g>
          {[t.bg, t.accent, t.ink, t.muted].map((c, i) => (
            <rect
              key={i}
              x={(i % 2) * 17}
              y={Math.floor(i / 2) * 17}
              width={17}
              height={17}
              fill={c}
            />
          ))}
        </g>
      ),
    },
    {
      name: 'Dark Mode for Visitors',
      line: 'Off: always light',
      picture: (
        <g>
          <rect width={17} height={34} fill={t.bg} />
          <rect x={17} width={17} height={34} fill="#0f172a" />
        </g>
      ),
    },
    {
      name: 'Shape and Motion',
      line: t.radius >= 10 ? 'Round corners, calm motion' : 'Soft corners, calm motion',
      picture: (
        <rect x={6} y={11} width={22} height={12} rx={Math.min(6, t.radius / 2)} fill={t.accent} />
      ),
    },
  ];
}

/**
 * Style, in the right panel: Shuffle in its header, the presets (six of the twelve here, each a live picture of this
 * site named under it with its accent, the one in use ringed), Keep While Shuffling, then Fine Tune's rows. Shuffle
 * is pressed at `shuffle` and the ring moves from `from` to `to`, Fine Tune's lines with it.
 */
export function StylePanel({
  from,
  to,
  shuffle,
}: {
  from: SiteTheme;
  to: SiteTheme;
  shuffle: number;
}) {
  const gap = 8;
  const tw = (R - L - gap) / 2;
  const th = 68;
  const pitch = 96;
  const presets: SiteTheme[] = [
    from,
    to,
    SOFTWARE.theme,
    ARCHITECTS.theme,
    SOFTWARE.remix,
    ARCHITECTS.remix,
  ];
  const tileX = (i: number) => L + (i % 2) * (tw + gap);
  const tileY = (i: number) => 77 + Math.floor(i / 2) * pitch;
  const ring = (i: number, className: string) => (
    <rect
      x={tileX(i) - 2}
      y={tileY(i) - 2}
      width={tw + 4}
      height={th + 4}
      rx={9}
      fill="none"
      strokeWidth={2}
      className={`${BRAND_LINE} ss-a ${className}`}
      style={at(shuffle + 0.2)}
    />
  );
  const chips = [
    { k: 'Type', w: 44, x: L, y: 0 },
    { k: 'Colours', w: 62, x: L + 50, y: 0 },
    { k: 'Shape', w: 52, x: L + 118, y: 0 },
    { k: 'Layout', w: 54, x: L, y: 32 },
  ];
  return (
    <g>
      <PanelHead title="Style">
        <g className="ss-a ss-press" style={at(shuffle)}>
          <rect x={W - 160} y={9} width={70} height={30} rx={8} className="fill-transparent" />
          <Glyph name="shuffle" x={W - 154} y={17.5} size={13} className={GLYPH_INK} />
          <text
            x={W - 136}
            y={capBandBaselineY(24, 12.5)}
            fontSize={12.5}
            fontWeight={550}
            className={INK}
          >
            Shuffle
          </text>
        </g>
      </PanelHead>
      <text
        x={L}
        y={capBandBaselineY(64, 10)}
        fontSize={10}
        fontWeight={650}
        letterSpacing={0.6}
        className={MUTED}
      >
        PRESETS
      </text>
      {presets.map((t, i) => (
        <g key={`${t.name}-${i}`}>
          <PresetPicture x={tileX(i)} y={tileY(i)} w={tw} h={th} theme={t} />
          <rect
            x={tileX(i) + 1}
            y={tileY(i) + th + 9}
            width={8}
            height={8}
            rx={1.5}
            fill={t.accent}
          />
          <text
            x={tileX(i) + 14}
            y={tileY(i) + th + 16.5}
            fontSize={11}
            fontWeight={500}
            className={INK}
          >
            {t.name}
          </text>
        </g>
      ))}
      {ring(0, 'ss-xout')}
      {ring(1, 'ss-fade')}

      <text x={L} y={capBandBaselineY(373, 11)} fontSize={11} fontWeight={550} className={SUBTLE}>
        Keep While Shuffling
      </text>
      <g transform="translate(0 386)">
        {chips.map((c) => {
          const on = c.k === 'Layout';
          return (
            <g key={c.k} transform={`translate(${c.x} ${c.y})`}>
              <rect
                x={0.5}
                y={0.5}
                width={c.w}
                height={26}
                rx={13}
                strokeWidth={1}
                className={
                  on
                    ? 'fill-brand-50 stroke-brand-500 dark:fill-brand-400/10 dark:stroke-brand-400'
                    : FIELD
                }
              />
              <text
                x={c.w / 2 + 0.5}
                y={capBandBaselineY(13.5, 11)}
                fontSize={11}
                fontWeight={on ? 600 : 500}
                textAnchor="middle"
                className={on ? BRAND_INK : SUBTLE}
              >
                {c.k}
              </text>
            </g>
          );
        })}
      </g>
      <line x1={0} x2={W} y1={459} y2={459} className={HAIRLINE} />
      <text
        x={L}
        y={capBandBaselineY(477, 10)}
        fontSize={10}
        fontWeight={650}
        letterSpacing={0.6}
        className={MUTED}
      >
        FINE TUNE
      </text>
      {fineTune(to).map((row, i) => {
        const before = fineTune(from)[i]!;
        const changes = before.line !== row.line;
        return (
          <g key={row.name} transform={`translate(${L} ${492 + i * 47})`}>
            <rect x={0.5} y={0.5} width={34} height={34} rx={7} className={FIELD} strokeWidth={1} />
            <svg x={0.5} y={0.5} width={34} height={34}>
              <clipPath id={`ss-tune-${i}`}>
                <rect width={34} height={34} rx={7} />
              </clipPath>
              <g clipPath={`url(#ss-tune-${i})`}>{row.picture}</g>
            </svg>
            <text x={46} y={14} fontSize={12} fontWeight={600} className={INK}>
              {row.name}
            </text>
            {changes ? (
              <>
                <text
                  x={46}
                  y={29}
                  fontSize={10.5}
                  className={`${MUTED} ss-a ss-xout`}
                  style={at(shuffle + 0.2)}
                >
                  {before.line}
                </text>
                <text
                  x={46}
                  y={29}
                  fontSize={10.5}
                  className={`${MUTED} ss-a ss-fade`}
                  style={at(shuffle + 0.2)}
                >
                  {row.line}
                </text>
              </>
            ) : (
              <text x={46} y={29} fontSize={10.5} className={MUTED}>
                {row.line}
              </text>
            )}
            <Glyph name="chevronRight" x={R - L - 12} y={11.5} size={11} className={GLYPH_MUTED} />
          </g>
        );
      })}
    </g>
  );
}
