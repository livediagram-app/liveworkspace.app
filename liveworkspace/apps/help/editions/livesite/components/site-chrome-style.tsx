// Style in the right panel as the help draws it (site-chrome.tsx's kit, split out of it for size): the presets as
// tiles with small live pictures, and Fine Tune's rows under them.
import type { ReactNode } from 'react';
import { Label, Lift } from '@liveworkspace/help-site/art/primitives';
import { HAIR, textW } from '@/editions/livedesign/components/illustrations/editor-chrome';
import { CornerCard, PANEL_W, ROW_H, SiteGlyph } from './site-chrome';

/** A preset: its name, its swatch, and the colours of its small live picture (drawn as they are in both
 *  appearances, since a preset's colours are what it is). */
type Preset = { name: string; ground: string; ink: string; accent: string; picture: string };

export const PRESETS: Preset[] = [
  {
    name: 'Warm Craft',
    ground: 'fill-orange-50',
    ink: 'fill-stone-800',
    accent: 'fill-orange-700',
    picture: 'fill-stone-800',
  },
  {
    name: 'Brutal',
    ground: 'fill-zinc-100',
    ink: 'fill-zinc-900',
    accent: 'fill-red-600',
    picture: 'fill-zinc-900',
  },
  {
    name: 'Gallery',
    ground: 'fill-white',
    ink: 'fill-neutral-800',
    accent: 'fill-neutral-900',
    picture: 'fill-neutral-900',
  },
  {
    name: 'Broadsheet',
    ground: 'fill-stone-100',
    ink: 'fill-stone-800',
    accent: 'fill-red-800',
    picture: 'fill-stone-900',
  },
];

/** One preset's tile: a small picture of the site's header and hero in its look, its swatch and name under it.
 *  `on` rings it, as the preset in use is. */
function PresetTile({
  x,
  y,
  w,
  preset,
  on,
}: {
  x: number;
  y: number;
  w: number;
  preset: Preset;
  on: boolean;
}) {
  const h = w * 0.55;
  return (
    <g>
      <g className="help-art-as-drawn">
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={3}
          className={`${preset.ground} stroke-slate-200`}
          strokeWidth={0.5}
        />
        <rect
          x={x + w / 2 - 6}
          y={y + 2.5}
          width={12}
          height={1.4}
          rx={0.7}
          className={preset.ink}
        />
        <rect
          x={x + 3.5}
          y={y + h * 0.36}
          width={w * 0.38}
          height={2.4}
          rx={1}
          className={preset.ink}
        />
        <rect
          x={x + 3.5}
          y={y + h * 0.36 + 3.6}
          width={w * 0.3}
          height={2.4}
          rx={1}
          className={preset.ink}
        />
        <rect
          x={x + 3.5}
          y={y + h * 0.36 + 8.5}
          width={8}
          height={2.6}
          rx={1.3}
          className={preset.accent}
        />
        <rect
          x={x + w * 0.56}
          y={y + h * 0.3}
          width={w * 0.36}
          height={h * 0.6}
          rx={1.5}
          className={preset.picture}
        />
        <circle cx={x + w * 0.74} cy={y + h * 0.6} r={w * 0.11} className="fill-white" />
        <circle cx={x + w * 0.73} cy={y + h * 0.6} r={w * 0.05} className={preset.accent} />
      </g>
      {on && (
        <rect
          x={x - 1.2}
          y={y - 1.2}
          width={w + 2.4}
          height={h + 2.4}
          rx={4}
          className="fill-none stroke-brand-500"
          strokeWidth={1.1}
        />
      )}
      <rect
        x={x + 1}
        y={y + h + 3.4}
        width={3.6}
        height={3.6}
        rx={0.8}
        className={`${preset.accent} stroke-slate-300 help-art-as-drawn`}
        strokeWidth={0.4}
      />
      <Label x={x + 7} y={y + h + 5.5} size={5.5} weight={500} tone="strong">
        {preset.name}
      </Label>
    </g>
  );
}

/** One Fine Tune row: a small picture of the site's own setting, the part's name over what it is now, a chevron. */
function FineTuneRow({
  x,
  y,
  w,
  name,
  now,
  picture,
}: {
  x: number;
  y: number;
  w: number;
  name: string;
  now: string;
  picture: ReactNode;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={17}
        rx={4}
        className="fill-white stroke-slate-200"
        strokeWidth={0.5}
      />
      <rect x={x + 3} y={y + 3} width={14} height={11} rx={2} className="fill-slate-50" />
      <g transform={`translate(${x + 10} ${y + 8.5})`}>{picture}</g>
      <Label x={x + 20} y={y + 5.8} size={5.2} weight={600} tone="strong">
        {name}
      </Label>
      <Label x={x + 20} y={y + 11.8} size={5} tone="muted">
        {now}
      </Label>
      <SiteGlyph name="chevron" x={x + w - 5} y={y + 8.5} s={0.55} />
    </g>
  );
}

/** The right panel holding Style, from (x, y), its outer corner square against the window and its inner top corner
 *  rounded: the corner card as its first row, the header with Shuffle and Close, the presets (Warm Craft in use), Keep
 *  While Shuffling and the Fine Tune rows. */
export function StylePanel({
  x,
  y = 0,
  w = PANEL_W,
  h,
}: {
  x: number;
  y?: number;
  w?: number;
  h: number;
}) {
  const pad = 7;
  const tileW = (w - pad * 2 - 6) / 2;
  const tileH = tileW * 0.55 + 10;
  const presetsY = y + 56;
  const keepY = presetsY + tileH * 2 + 6;
  const tuneY = keepY + 22;
  const chips = ['Type', 'Colours', 'Shape', 'Layout'];
  const chipX = chips.map(
    (_, i) => x + pad + chips.slice(0, i).reduce((a, c) => a + textW(c, 5) + 9, 0),
  );
  return (
    <g>
      <Lift x={x} y={y} w={w} h={h} r={10} />
      <path
        d={`M${x + w} ${y} H${x + 10} a10 10 0 0 0 -10 10 V${y + h} H${x + w} Z`}
        className="fill-white stroke-slate-200"
        strokeWidth={HAIR}
      />
      <CornerCard right={x + w - 2} y={y + 3} joined />
      <line
        x1={x + 6}
        y1={y + ROW_H + 6}
        x2={x + w - 6}
        y2={y + ROW_H + 6}
        className="stroke-slate-200"
        strokeWidth={HAIR}
      />
      <Label x={x + pad} y={y + 40} size={8} weight={700} tone="strong">
        Style
      </Label>
      <SiteGlyph name="shuffle" x={x + w - 44} y={y + 40} s={0.6} />
      <Label x={x + w - 39} y={y + 40.5} size={6} weight={500} tone="strong">
        Shuffle
      </Label>
      <circle cx={x + w - 9} cy={y + 40} r={5.5} className="fill-slate-100" />
      <SiteGlyph name="close" x={x + w - 9} y={y + 40} s={0.55} />
      <Label x={x + pad} y={presetsY - 6} size={5} weight={700} tone="muted">
        PRESETS
      </Label>
      {PRESETS.map((p, i) => (
        <PresetTile
          key={p.name}
          x={x + pad + (i % 2) * (tileW + 6)}
          y={presetsY + Math.floor(i / 2) * tileH}
          w={tileW}
          preset={p}
          on={i === 0}
        />
      ))}
      <Label x={x + pad} y={keepY} size={5.5} weight={500} tone="body">
        Keep While Shuffling
      </Label>
      {chips.map((c, i) => {
        const on = c === 'Layout';
        const cw = textW(c, 5) + 7;
        return (
          <g key={c}>
            <rect
              x={chipX[i]}
              y={keepY + 5}
              width={cw}
              height={9}
              rx={4.5}
              className={on ? 'fill-brand-50 stroke-brand-300' : 'fill-white stroke-slate-200'}
              strokeWidth={0.5}
            />
            <Label
              x={(chipX[i] ?? x) + cw / 2}
              y={keepY + 9.8}
              size={5}
              weight={on ? 600 : 500}
              anchor="middle"
              tone={on ? 'accent' : 'body'}
            >
              {c}
            </Label>
          </g>
        );
      })}
      <Label x={x + pad} y={tuneY} size={5} weight={700} tone="muted">
        FINE TUNE
      </Label>
      <FineTuneRow
        x={x + pad}
        y={tuneY + 5}
        w={w - pad * 2}
        name="Type"
        now="Fraunces with Inter"
        picture={
          <Label x={0} y={0.5} size={7} weight={700} anchor="middle" tone="strong">
            Aa
          </Label>
        }
      />
      <FineTuneRow
        x={x + pad}
        y={tuneY + 24}
        w={w - pad * 2}
        name="Colours"
        now="Accent locked"
        picture={
          <g className="help-art-as-drawn">
            <circle cx={-4} cy={0} r={2.6} className="fill-orange-700" />
            <circle
              cx={0}
              cy={0}
              r={2.6}
              className="fill-orange-50 stroke-slate-300"
              strokeWidth={0.4}
            />
            <circle cx={4} cy={0} r={2.6} className="fill-stone-800" />
          </g>
        }
      />
      <FineTuneRow
        x={x + pad}
        y={tuneY + 43}
        w={w - pad * 2}
        name="Dark Mode for Visitors"
        now="Off"
        picture={<SiteGlyph name="previewDark" x={0} y={0} s={0.6} />}
      />
      <FineTuneRow
        x={x + pad}
        y={tuneY + 62}
        w={w - pad * 2}
        name="Shape and Motion"
        now="Soft · Calm"
        picture={
          <rect
            x={-4.5}
            y={-3}
            width={9}
            height={6}
            rx={2}
            className="fill-none stroke-slate-500"
            strokeWidth={0.8}
          />
        }
      />
    </g>
  );
}
