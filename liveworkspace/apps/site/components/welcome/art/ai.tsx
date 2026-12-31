'use client';

// Your AI: Built-In AI, My Work’s Key and No AI as satellites orbiting the prism, in the options' order round the ring,
// the chosen one lit and beamed to from the prism, each a button picking it. No AI is a little smaller and takes no
// beam: picked, only its ring is lit. Part of the welcome's stage (../art.tsx).

import { KeyIcon, LockIcon, NoAiIcon, SparkIcon } from '../icons';
import { At, FollowBeam, Halo, Orbit, Prism, Satellite, StageLabel } from '../stage-parts';
import { type ArtItems, type ArtState, W, H, CX, CY, PW, PH, PCX, ArtButton, Frame } from './frame';
import { OrbitField, Orbiter, type Hub, type Ring } from './orbit';
import { useOwnSpaceName } from '@liveworkspace/ui/own-space';

/** The three, a third of a lap apart and in the options' order as the ring turns: Built-In AI on the left, My Work’s Key
 *  up on the right, No AI in front. */
export const AI_ITEMS = [
  {
    key: 'built-in',
    angle: 200,
    title: 'Built-In AI',
    sub: 'Included · daily allowance',
    color: '#84cc16',
    beam: { light: '#65a30d', dark: '#a3e635' },
    tone: 'text-lime-700 dark:text-lime-300',
  },
  {
    key: 'own',
    angle: 320,
    // Named by the space it is for, where it is drawn.
    title: 'Your Key',
    sub: 'Anthropic or OpenAI',
    color: '#f59e0b',
    beam: { light: '#d97706', dark: '#f59e0b' },
    tone: 'text-amber-700 dark:text-amber-300',
  },
  {
    key: 'off',
    angle: 80,
    title: 'No AI',
    sub: 'Hidden in every app',
    color: '#64748b',
    beam: null,
    tone: 'text-slate-700 dark:text-slate-200',
  },
] as const;

/** A lap in 72 seconds, its own pace beside Connect's minute. */
export const AI_LAP_S = 72;

export function AiArt({
  me,
  phone,
  items = {},
}: {
  me: ArtState;
  phone: boolean;
  items?: ArtItems;
}) {
  const name = useOwnSpaceName();
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 92 : CY;
  const { own, off, saved } = me.ai;
  const on = { 'built-in': !own && !off, own, off } as const;
  const ring: Ring = {
    cx,
    cy: cy + 20,
    rx: phone ? 140 : 330,
    ry: phone ? 72 : 110,
    tilt: -8,
    lap: AI_LAP_S,
    dir: 1,
  };
  const prism = phone ? 104 : 150;
  const hub: Hub = { x: cx, y: cy - 8, half: prism / 2 };
  const sizeOf = (key: string) => (key === 'off' ? (phone ? 52 : 72) : phone ? 62 : 90);
  const glyph = (key: string) =>
    key === 'built-in' ? (
      <SparkIcon size={phone ? 26 : 36} strokeWidth={1.8} />
    ) : key === 'own' ? (
      <KeyIcon size={phone ? 26 : 36} strokeWidth={1.8} />
    ) : (
      <NoAiIcon size={phone ? 22 : 28} strokeWidth={1.8} />
    );
  const interactive = AI_ITEMS.some((s) => items[s.key]);
  return (
    <OrbitField phone={phone}>
      <Frame width={w} height={h} label={interactive ? 'Your AI, in the picture' : undefined}>
        <div aria-hidden>
          <Halo
            x={cx}
            y={cy + 10}
            r={phone ? 130 : 220}
            color={{ light: '#65a30d', dark: '#84cc16' }}
            alpha={0.16}
            darkAlpha={0.25}
          />
          <Orbit
            cx={ring.cx}
            cy={ring.cy}
            rx={ring.rx}
            ry={ring.ry}
            rotate={ring.tilt}
            width={w}
            height={h}
          />
          {!phone ? (
            <Orbit cx={cx} cy={cy + 20} rx={210} ry={70} rotate={10} width={w} height={h} faint />
          ) : null}
          {AI_ITEMS.map((s) =>
            s.beam ? (
              <FollowBeam
                key={s.key}
                id={`wl-ai-${phone ? 'p' : 'd'}-${s.key}`}
                ring={ring}
                angle={s.angle}
                x0={cx}
                y0={cy + 10}
                color={s.beam}
                lit={on[s.key]}
                width={w}
                height={h}
              />
            ) : null,
          )}
          <At x={cx - prism / 2} y={cy - 8 - prism / 2} style={{ zIndex: 2 }}>
            <Prism app={null} size={prism} />
          </At>
        </div>
        {AI_ITEMS.map((s) => {
          const size = sizeOf(s.key);
          const box = Math.max(size, 44);
          return (
            <Orbiter
              key={s.key}
              ring={ring}
              angle={s.angle}
              hub={hub}
              label={
                phone ? undefined : (
                  <At x={-90} y={size / 2 + 8} className="flex w-[180px] justify-center">
                    <StageLabel title={s.key === 'own' ? `${name}’s Key` : s.title} sub={s.sub} />
                  </At>
                )
              }
            >
              <At x={-box / 2} y={-box / 2}>
                <ArtButton item={items[s.key]} size={size}>
                  <Satellite size={size} color={s.color} lit={on[s.key]}>
                    <span
                      className={`wl-ease ${on[s.key] ? s.tone : 'text-slate-400 dark:text-slate-500'}`}
                    >
                      {glyph(s.key)}
                    </span>
                  </Satellite>
                </ArtButton>
              </At>
              {s.key === 'own' && saved ? (
                <At aria-hidden x={size / 2 - 14} y={-size / 2 - 6}>
                  <span className="wl-pop flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg dark:bg-emerald-500">
                    <LockIcon size={15} strokeWidth={2.2} />
                  </span>
                </At>
              ) : null}
            </Orbiter>
          );
        })}
      </Frame>
    </OrbitField>
  );
}
