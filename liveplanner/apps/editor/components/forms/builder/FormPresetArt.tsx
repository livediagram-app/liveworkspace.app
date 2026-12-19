// A Form preset's drawing (docs/specs/026-plan/configure.md "Form presets"): a small form page showing the idea, each
// its own at a glance: a survey's choices, a request's wide page with a picture, a sign-up's count to its limit, an
// RSVP's calendar, a poll's bars, feedback's stars. Drawn on the dialog hero's tokens with the product palette's hues,
// as a board preset's is (PresetArt). Decorative: aria-hidden.
import type { ReactNode } from 'react';
import { HERO_TOKEN_STYLE } from '@liveworkspace/ui/dialog-hero';
import { Tint } from '@/components/plan/configure/preset-art-parts';
import type { FormPresetId } from './form-presets';

const LINE = 'var(--hero-line)';
const SOFT = 'var(--hero-soft)';
const PAGE = 'fill-white dark:fill-slate-700';

// The page: narrow (32 wide) or wide (60), its title bar in the brand.
function Page({ wide, children }: { wide: boolean; children?: ReactNode }) {
  const w = wide ? 60 : 32;
  const x = (80 - w) / 2;
  return (
    <>
      <rect
        x={x}
        y={5}
        width={w}
        height={51}
        rx={2.5}
        className={PAGE}
        stroke={LINE}
        strokeWidth={0.6}
      />
      <Tint hue="brand">
        <rect x={x + 4} y={9} width={w * 0.55} height={3} rx={1.5} />
      </Tint>
      {children}
    </>
  );
}

const field = (x: number, y: number, w: number) => (
  <rect x={x} y={y} width={w} height={6} rx={1.5} fill={SOFT} stroke={LINE} strokeWidth={0.5} />
);

const DRAWINGS: Record<FormPresetId, () => ReactNode> = {
  // Survey: a narrow page of choices, one picked.
  survey: () => (
    <Page wide={false}>
      {[17, 25, 33, 41].map((y, i) => (
        <g key={y}>
          <circle cx={28.5} cy={y + 2} r={2} fill="none" stroke={LINE} strokeWidth={0.8} />
          {i === 1 ? (
            <Tint hue="violet">
              <circle cx={28.5} cy={y + 2} r={1.2} />
            </Tint>
          ) : null}
          <rect x={33} y={y + 1} width={16 - (i % 2) * 4} height={2} rx={1} fill={LINE} />
        </g>
      ))}
    </Page>
  ),
  // Request Form: a wide page, a long answer and a picture.
  request: () => (
    <Page wide>
      {field(14, 16, 52)}
      <rect
        x={14}
        y={25}
        width={30}
        height={22}
        rx={1.5}
        fill={SOFT}
        stroke={LINE}
        strokeWidth={0.5}
      />
      <Tint hue="sky">
        <rect x={48} y={25} width={18} height={14} rx={1.5} fillOpacity={0.35} />
        <path d="M50 37l4-5 3 3 3-4 4 6z" />
      </Tint>
    </Page>
  ),
  // Sign-Up Sheet: fields, then a count filling up to its limit.
  'sign-up': () => (
    <Page wide={false}>
      {field(28, 16, 24)}
      {field(28, 25, 24)}
      <rect x={28} y={38} width={24} height={4} rx={2} fill={SOFT} />
      <Tint hue="emerald">
        <rect x={28} y={38} width={19} height={4} rx={2} />
      </Tint>
      <rect x={28} y={46} width={10} height={2} rx={1} fill={LINE} />
    </Page>
  ),
  // Event RSVP: a calendar leaf beside the page, its day picked out.
  rsvp: () => (
    <>
      <Page wide={false}>
        {field(28, 16, 24)}
        {field(28, 25, 24)}
      </Page>
      <rect
        x={50}
        y={30}
        width={22}
        height={20}
        rx={2.5}
        className={PAGE}
        stroke={LINE}
        strokeWidth={0.6}
      />
      <Tint hue="orange">
        <rect x={50} y={30} width={22} height={6} rx={2.5} />
        <circle cx={61} cy={43} r={3.2} />
      </Tint>
    </>
  ),
  // Quick Poll: three bars of votes, the winner in the brand.
  poll: () => (
    <Page wide={false}>
      {[
        [17, 20, 'violet'],
        [26, 12, 'slate'],
        [35, 7, 'slate'],
      ].map(([y, w, hue]) => (
        <Tint key={y as number} hue={hue as 'violet' | 'slate'}>
          <rect x={28} y={y as number} width={w as number} height={5} rx={1.5} />
        </Tint>
      ))}
      <Tint hue="emerald">
        <path
          d="M30 46l2.5 2.5 5-5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      </Tint>
    </Page>
  ),
  // Feedback: a wide page, a row of stars and a long answer.
  feedback: () => (
    <Page wide>
      <Tint hue="amber">
        {[16, 24, 32, 40].map((x) => (
          <path
            key={x}
            d={`M${x + 3} 16l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z`}
          />
        ))}
      </Tint>
      <path d="M51 16l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" fill={LINE} />
      <rect
        x={14}
        y={28}
        width={52}
        height={20}
        rx={1.5}
        fill={SOFT}
        stroke={LINE}
        strokeWidth={0.5}
      />
      <rect x={17} y={32} width={36} height={2} rx={1} fill={LINE} />
      <rect x={17} y={37} width={28} height={2} rx={1} fill={LINE} />
    </Page>
  ),
};

export function FormPresetArt({ id, className }: { id: FormPresetId; className?: string }) {
  return (
    <svg
      viewBox="0 0 80 56"
      className={`[color-scheme:light] dark:[color-scheme:dark] ${className ?? ''}`}
      style={HERO_TOKEN_STYLE}
      aria-hidden="true"
      data-preset-art={id}
    >
      <rect width={80} height={56} fill="var(--hero-paper)" />
      {DRAWINGS[id]()}
    </svg>
  );
}
