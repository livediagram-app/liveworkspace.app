// Style's card art (lib/landing-content.tsx "theme"; Theme Studio's controls, named Style in the editor): presets
// shown on the site's own page, a type pairing and its contrast between sizes, a palette with locks, colours from a photo, the contrast check, shape and motion, and
// Shuffle and Remix.

import type { CSSProperties } from 'react';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import { ARCHITECTS, BAKERY, SOFTWARE, type SiteTheme } from '../site-mock/sites';
import {
  Chip,
  CHROME,
  CYAN,
  CYAN_TEXT,
  Flow,
  GREEN,
  MiniSite,
  RED,
  SOFT,
  TEXT,
  Tick,
  WELL,
} from './site-kit';

/** Presets: three complete Themes, each previewed on the site's own home page, one chosen. */
export function ThemePresetsArt() {
  const looks: SiteTheme[] = [BAKERY.theme, BAKERY.remix, ARCHITECTS.remix];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {looks.map((t, i) => (
          <g key={t.name}>
            <MiniSite x={18 + i * 94} y={10} w={82} h={62} theme={t} />
            {i === 1 ? (
              <rect
                x={16 + i * 94}
                y={8}
                width={86}
                height={66}
                rx={3}
                fill="none"
                stroke={CYAN}
                strokeWidth={1.4}
                className="fa-e-pop"
                style={at(0.4)}
              />
            ) : null}
            <text
              x={59 + i * 94}
              y={84}
              fontSize={6}
              fontWeight={600}
              textAnchor="middle"
              className={i === 1 ? CYAN_TEXT : SOFT}
            >
              {t.name}
            </text>
          </g>
        ))}
      </svg>
    </Frame>
  );
}

/** Type: a heading face beside a body face, and the contrast between sizes stepping up from the body. */
export function TypePairArt() {
  const steps = [1, 1.33, 1.77, 2.36, 3.15];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <text x={28} y={58} fontSize={38} fontFamily="Georgia, serif" className={TEXT}>
          Aa
        </text>
        <text x={84} y={58} fontSize={22} className={SOFT}>
          Aa
        </text>
        <text x={28} y={80} fontSize={6} className={SOFT}>
          Heading and body
        </text>
        <rect x={140} y={12} width={140} height={74} rx={6} className={CHROME} strokeWidth={0.7} />
        <text x={148} y={24} fontSize={6} fontWeight={700} className={TEXT}>
          Contrast 1.33
        </text>
        {steps.map((s, i) => (
          <g key={s}>
            <rect
              x={150 + i * 25}
              y={78 - s * 14}
              width={16}
              height={s * 14}
              rx={2}
              fill={CYAN}
              opacity={0.35 + i * 0.15}
              className="fa-e-rise"
              style={at(0.2 + i * 0.12)}
            />
          </g>
        ))}
      </svg>
    </Frame>
  );
}

const PALETTE = ['#F6EFE4', '#2B1D14', '#B4532A', '#5B6236', '#FBF7F0'];

function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        r={5}
        className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
        strokeWidth={0.6}
      />
      <rect
        x={-2.2}
        y={-0.6}
        width={4.4}
        height={3.4}
        rx={0.7}
        className="fill-slate-600 dark:fill-slate-300"
      />
      <path
        d="M-1.3 -0.6 v-1 a1.3 1.3 0 0 1 2.6 0 v1"
        fill="none"
        className="stroke-slate-600 dark:stroke-slate-300"
        strokeWidth={0.7}
      />
    </g>
  );
}

/** Palette: the site's colours, two locked, the rest drawn afresh around them. */
export function PaletteLocksArt() {
  const fresh = ['#EAF0EE', '#2B1D14', '#B4532A', '#0E6B70', '#FFFFFF'];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {PALETTE.map((c, i) => (
          <g key={i}>
            <rect
              x={36 + i * 48}
              y={22}
              width={38}
              height={38}
              rx={8}
              fill={c}
              className="stroke-slate-200 dark:stroke-slate-700"
              strokeWidth={0.7}
            />
            {i === 1 || i === 2 ? null : (
              <rect
                x={36 + i * 48}
                y={22}
                width={38}
                height={38}
                rx={8}
                fill={fresh[i]}
                className="fa-e-in stroke-slate-200 dark:stroke-slate-700"
                strokeWidth={0.7}
                style={at(0.4 + i * 0.1)}
              />
            )}
            {i === 1 || i === 2 ? <Lock x={70 + i * 48} y={24} /> : null}
          </g>
        ))}
        <text x={36} y={78} fontSize={6} className={SOFT}>
          Locked colours stay when you Shuffle
        </text>
      </svg>
    </Frame>
  );
}

/** From a Photo: a picture's colours drawn out into a palette. */
export function PhotoPaletteArt() {
  const picked = ['#C98A4B', '#F2D3A6', '#5B6236', '#2B1D14'];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect
          x={22}
          y={12}
          width={104}
          height={72}
          rx={6}
          fill="#FBF7F0"
          className="stroke-slate-300 dark:stroke-slate-600"
          strokeWidth={0.6}
        />
        <rect x={22} y={60} width={104} height={24} fill="#5B6236" />
        <ellipse cx={58} cy={52} rx={24} ry={18} fill="#C98A4B" />
        <path
          d="M44 48 q12 -6 24 0 M46 56 q11 -6 22 0"
          stroke="#F2D3A6"
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
        />
        <rect x={84} y={40} width={34} height={18} rx={9} fill="#A86A33" />
        <Flow x1={134} x2={160} y={48} />
        {picked.map((c, i) => (
          <g key={c} className="fa-e-pop" style={at(0.4 + i * 0.15)}>
            <rect
              x={170 + i * 28}
              y={34}
              width={22}
              height={28}
              rx={5}
              fill={c}
              className="stroke-slate-200 dark:stroke-slate-700"
              strokeWidth={0.6}
            />
          </g>
        ))}
        <Chip
          x={170}
          y={70}
          w={58}
          label="From a Photo"
          className="fill-brand-50 dark:fill-brand-950"
          textClassName={CYAN_TEXT}
        />
      </svg>
    </Frame>
  );
}

/** The contrast check: a pair under AA marked, and the nearest pass it offers. */
export function ContrastCheckArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <g>
          <rect x={22} y={18} width={110} height={44} rx={6} fill="#F6EFE4" />
          <text x={32} y={45} fontSize={13} fontFamily="Georgia, serif" fill="#D9A15F">
            Today’s bake
          </text>
          <Chip
            x={42}
            y={70}
            w={70}
            label="2.1:1 · under AA"
            className="fill-red-50 dark:fill-red-950"
            textClassName="fill-red-700 dark:fill-red-300"
          />
          <circle cx={30} cy={76} r={2.6} fill={RED} />
        </g>
        <Flow x1={140} x2={164} y={40} />
        <g className="fa-e-pop" style={at(0.5)}>
          <rect x={172} y={18} width={110} height={44} rx={6} fill="#F6EFE4" />
          <text x={182} y={45} fontSize={13} fontFamily="Georgia, serif" fill="#8A4A1F">
            Today’s bake
          </text>
          <Chip
            x={188}
            y={70}
            w={78}
            label="5.6:1 · nearest pass"
            className="fill-emerald-50 dark:fill-emerald-950"
            textClassName="fill-emerald-700 dark:fill-emerald-300"
          />
          <Tick x={180} y={76} r={3.4} colour={GREEN} />
        </g>
      </svg>
    </Frame>
  );
}

/** Corners and motion: Square, Soft and Round on every corner the Theme governs, and Calm, Lively, Snappy (or None). */
export function ShapeMotionArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {[
          ['Square', 0],
          ['Soft', 5],
          ['Round', 11],
        ].map(([name, r], i) => (
          <g key={name}>
            <rect
              x={22 + i * 50}
              y={26}
              width={42}
              height={22}
              rx={Number(r)}
              fill={i === 1 ? CYAN : undefined}
              className={i === 1 ? undefined : WELL}
            />
            <text
              x={43 + i * 50}
              y={62}
              fontSize={6}
              textAnchor="middle"
              fontWeight={i === 1 ? 700 : 500}
              className={i === 1 ? CYAN_TEXT : SOFT}
            >
              {name}
            </text>
          </g>
        ))}
        <rect x={180} y={14} width={100} height={68} rx={6} className={CHROME} strokeWidth={0.7} />
        <path
          d="M190 68 C 215 68 222 26 270 26"
          fill="none"
          stroke={CYAN}
          strokeWidth={1.4}
          className="fa-e-draw"
          style={{ ...at(0.3), '--e-len': 100 } as CSSProperties}
        />
        <circle cx={270} cy={26} r={2.6} fill={CYAN} />
        {['Calm', 'Lively', 'Snappy'].map((n, i) => (
          <text
            key={n}
            x={194 + i * 30}
            y={78}
            fontSize={5.6}
            fontWeight={i === 0 ? 700 : 500}
            className={i === 0 ? CYAN_TEXT : SOFT}
          >
            {n}
          </text>
        ))}
      </svg>
    </Frame>
  );
}

/** Shuffle and Remix: a fresh take on the same site, and the way back. */
export function ShuffleRemixArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <MiniSite x={22} y={12} w={96} h={66} site={SOFTWARE} />
        <g className="fa-e-pop" style={at(0.5)}>
          <MiniSite x={182} y={12} w={96} h={66} site={SOFTWARE} theme={SOFTWARE.remix} />
        </g>
        <g transform="translate(126 30)">
          <rect width={48} height={14} rx={7} fill={CYAN} />
          <text x={24} y={9.6} fontSize={6.2} fontWeight={700} fill="#ffffff" textAnchor="middle">
            Shuffle
          </text>
          <rect y={20} width={48} height={14} rx={7} className={WELL} />
          <text
            x={24}
            y={29.6}
            fontSize={6.2}
            fontWeight={600}
            textAnchor="middle"
            className={TEXT}
          >
            Remix
          </text>
        </g>
        <text x={150} y={88} fontSize={5.6} textAnchor="middle" className={SOFT}>
          Undo takes you back
        </text>
      </svg>
    </Frame>
  );
}
