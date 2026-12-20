// The Style panel drawn for the marketing scenes (site-editor.md "Style"): the presets as live previews of the
// site, then Fine Tune's rows. Drawn in the right panel's coordinates, LANE.w wide.

import { ARCHITECTS, SOFTWARE, type SiteTheme } from '../site-mock/sites';
import { at, BRAND, BRAND_INK, BRAND_LINE, BRAND_SOFT, FAINT, INK, MUTED } from './scene-chrome';
import { Body, Heading, W } from './scene-panel-parts';

/** A preset's live mini preview: this site's header and first section in that preset's type, palette and shape. */
function PresetPreview({
  x,
  y,
  theme,
  name,
}: {
  x: number;
  y: number;
  theme: SiteTheme;
  name: string;
}) {
  const w = (W - 44) / 2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={w}
        height={60}
        rx={9}
        fill={theme.bg}
        className="stroke-slate-200 dark:stroke-slate-700"
        strokeWidth={1}
      />
      <text
        x={10}
        y={16}
        fontSize={7.5}
        fontFamily={theme.heading}
        fontWeight={theme.headingWeight}
        fill={theme.ink}
      >
        {name}
      </text>
      <rect
        x={w - 34}
        y={10}
        width={24}
        height={7}
        rx={Math.min(3.5, theme.radius)}
        fill={theme.accent}
      />
      <text
        x={10}
        y={38}
        fontSize={15}
        fontFamily={theme.heading}
        fontWeight={theme.headingWeight}
        fill={theme.ink}
      >
        Aa
      </text>
      <rect x={38} y={29} width={w - 52} height={4} rx={2} fill={theme.ink} opacity={0.75} />
      <rect
        x={38}
        y={37}
        width={(w - 52) * 0.7}
        height={3}
        rx={1.5}
        fill={theme.muted}
        opacity={0.6}
      />
      <rect
        x={10}
        y={46}
        width={30}
        height={7}
        rx={Math.min(3.5, theme.radius)}
        fill={theme.accent}
      />
    </g>
  );
}

/**
 * Style (site-editor.md "Style"), in the right panel: Shuffle in its header, the twelve presets on top (six shown,
 * each a live preview of this site, the one in use ringed), Keep While Shuffling, then Fine Tune's rows for Type,
 * Colours, Dark Mode for Visitors and Shape and Motion, each with a picture of the site's own setting.
 */
export function StylePanel({
  name,
  from,
  to,
  shuffle,
}: {
  name: string;
  from: SiteTheme;
  to: SiteTheme;
  shuffle: number;
}) {
  const tile = (W - 44) / 2;
  const presets: SiteTheme[] = [
    from,
    to,
    SOFTWARE.theme,
    ARCHITECTS.theme,
    SOFTWARE.remix,
    ARCHITECTS.remix,
  ];
  const ring = (i: number, className: string, delay: number) => (
    <rect
      x={16 + (i % 2) * (tile + 12) - 3}
      y={74 + Math.floor(i / 2) * 84 - 3}
      width={tile + 6}
      height={66}
      rx={11}
      fill="none"
      strokeWidth={2}
      className={`${BRAND_LINE} ss-a ${className}`}
      style={at(delay)}
    />
  );
  return (
    <Body title="Style">
      <g transform={`translate(${W - 100} 12)`}>
        <g className="ss-a ss-press" style={at(shuffle)}>
          <rect width={84} height={28} rx={14} className={BRAND} />
          <text x={42} y={18.5} fontSize={12} fontWeight={650} fill="#ffffff" textAnchor="middle">
            Shuffle
          </text>
        </g>
      </g>
      <Heading y={62} label="Presets" />
      {presets.map((t, i) => (
        <g key={`${t.name}-${i}`}>
          <PresetPreview
            x={16 + (i % 2) * (tile + 12)}
            y={74 + Math.floor(i / 2) * 84}
            theme={t}
            name={name}
          />
          <text
            x={16 + (i % 2) * (tile + 12) + tile / 2}
            y={74 + Math.floor(i / 2) * 84 + 76}
            fontSize={10.5}
            textAnchor="middle"
            className={MUTED}
          >
            {t.name}
          </text>
        </g>
      ))}
      {ring(0, 'ss-xout', shuffle + 0.2)}
      {ring(1, 'ss-fade', shuffle + 0.2)}
      <Heading y={344} label="Keep While Shuffling" />
      {['Type', 'Colours', 'Shape', 'Layouts'].map((k, i) => {
        const x = [16, 70, 140, 198][i]!;
        const w = [48, 64, 52, 42][i]! + 0;
        return (
          <g key={k} transform={`translate(${x} 354)`}>
            <rect width={w} height={24} rx={12} className={i === 1 ? BRAND_SOFT : `${FAINT}`} />
            <text
              x={w / 2}
              y={16}
              fontSize={11}
              fontWeight={i === 1 ? 650 : 500}
              textAnchor="middle"
              className={i === 1 ? BRAND_INK : INK}
            >
              {k}
            </text>
          </g>
        );
      })}
      <Heading y={406} label="Fine Tune" />
      {(
        [
          ['Type', `${to.name} pairing, 1.33 steps`],
          ['Colours', 'Five colours, one locked'],
          ['Dark Mode for Visitors', 'Follows their device'],
          ['Shape and Motion', 'Soft corners, Calm'],
        ] as const
      ).map(([k, v], i) => (
        <g key={k} transform={`translate(16 ${416 + i * 52})`}>
          <rect width={W - 32} height={44} rx={9} className={FAINT} />
          <g transform="translate(10 8)">
            {i === 0 ? (
              <text
                x={0}
                y={21}
                fontSize={19}
                fontFamily={to.heading}
                fontWeight={to.headingWeight}
                className={INK}
              >
                Aa
              </text>
            ) : i === 1 ? (
              [to.bg, to.ink, to.accent].map((c, j) => (
                <rect
                  key={j}
                  x={j * 9}
                  y={4}
                  width={14}
                  height={20}
                  rx={4}
                  fill={c}
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeWidth={1}
                />
              ))
            ) : i === 2 ? (
              <g>
                <rect
                  x={0}
                  y={4}
                  width={16}
                  height={20}
                  rx={4}
                  fill={to.bg}
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeWidth={1}
                />
                <rect x={14} y={4} width={16} height={20} rx={4} fill="#0f172a" />
              </g>
            ) : (
              <rect
                x={2}
                y={5}
                width={26}
                height={18}
                rx={Math.min(9, to.radius)}
                fill="none"
                strokeWidth={1.6}
                className="stroke-slate-500 dark:stroke-slate-400"
              />
            )}
          </g>
          <text x={52} y={19} fontSize={12} fontWeight={600} className={INK}>
            {k}
          </text>
          <text x={52} y={34} fontSize={10.5} className={MUTED}>
            {v}
          </text>
          <path
            d={`M${W - 52} 17 l5 5 l-5 5`}
            fill="none"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-slate-400"
          />
        </g>
      ))}
    </Body>
  );
}
