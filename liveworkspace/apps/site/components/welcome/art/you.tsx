'use client';

// You: the person's avatar in their colour, the ten presence colours orbiting it (each a button picking it, the one
// worn ringed and growing to it), and their time. Part of the welcome's stage (../art.tsx).

import { PRESENCE_COLOURS } from '@liveworkspace/settings/presence';
import { CheckIcon } from '../icons';
import { At, Cursor, Halo, Orbit, tint } from '../stage-parts';
import { type ArtItems, type ArtState, W, H, CX, CY, PW, PH, PCX, ArtButton, Frame } from './frame';
import { OrbitField, Orbiter, type Hub, type Ring } from './orbit';

/** A lap in 90 seconds, the other way to Connect's. */
export const YOU_LAP_S = 90;

function Orbs({
  me,
  ring,
  hub,
  big,
  small,
  items,
}: {
  me: ArtState;
  ring: Ring;
  hub: Hub;
  big: number;
  small: number;
  items: ArtItems;
}) {
  return (
    <>
      {PRESENCE_COLOURS.map((c, k) => {
        const picked = c.value === me.colour.value;
        const size = picked ? big : small;
        const box = Math.max(big, 44);
        return (
          <Orbiter key={c.name} ring={ring} angle={-24 + k * 36} hub={hub}>
            <At x={-box / 2} y={-box / 2}>
              <ArtButton item={items[c.value]} size={box}>
                <span
                  className="wl-orb flex items-center justify-center rounded-full"
                  data-picked={picked || undefined}
                  style={
                    {
                      width: size,
                      height: size,
                      '--wl-l': c.deep,
                      '--wl-d': c.value,
                      '--wl-glow': tint(c.value, picked ? 0.7 : 0.45),
                    } as React.CSSProperties
                  }
                >
                  {picked ? (
                    <CheckIcon
                      size={Math.round(size * 0.46)}
                      strokeWidth={3}
                      className="wl-pop text-white"
                    />
                  ) : null}
                </span>
              </ArtButton>
            </At>
          </Orbiter>
        );
      })}
    </>
  );
}

export function YouArt({
  me,
  phone,
  items = {},
}: {
  me: ArtState;
  phone: boolean;
  items?: ArtItems;
}) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 104 : CY + 10;
  const orb = phone ? 120 : 172;
  const ring: Ring = {
    cx,
    cy,
    rx: phone ? 150 : 300,
    ry: phone ? 58 : 92,
    tilt: -6,
    lap: YOU_LAP_S,
    dir: -1,
  };
  const hub: Hub = { x: cx, y: cy, half: orb / 2 };
  const interactive = PRESENCE_COLOURS.some((c) => items[c.value]);
  return (
    <OrbitField phone={phone}>
      <Frame width={w} height={h} label={interactive ? 'Your colour, in the picture' : undefined}>
        <Halo
          x={cx}
          y={cy}
          r={phone ? 140 : 220}
          color={me.colour.value}
          alpha={0.25}
          darkAlpha={0.4}
        />
        <Orbit
          cx={cx}
          cy={cy}
          rx={phone ? 150 : 300}
          ry={phone ? 58 : 92}
          rotate={-6}
          width={w}
          height={h}
        />
        <Orbs
          me={me}
          ring={ring}
          hub={hub}
          big={phone ? 34 : 48}
          small={phone ? 18 : 28}
          items={items}
        />
        <At aria-hidden x={cx - orb / 2} y={cy - orb / 2} style={{ zIndex: 2 }}>
          <span
            className="wl-avatar flex items-center justify-center rounded-full font-bold tracking-[-0.03em] text-white wl-ease"
            style={
              {
                width: orb,
                height: orb,
                fontSize: Math.round(orb * 0.35),
                '--wl-c': me.colour.value,
                '--wl-deep': me.colour.deep,
              } as React.CSSProperties
            }
          >
            <span className="text-optical-centre">{me.initials}</span>
          </span>
        </At>
        <At aria-hidden x={cx + (phone ? 40 : 70)} y={cy + (phone ? 40 : 50)} style={{ zIndex: 4 }}>
          <span
            className="wl-drift block"
            style={{ '--wl-reach': phone ? 0.6 : 1 } as React.CSSProperties}
          >
            <Cursor fill={me.colour.deep} name={me.displayName} size={phone ? 24 : 30} />
          </span>
        </At>
        {me.timeLabel && !phone ? (
          <At aria-hidden x={cx - 250} y={cy + 150} className="flex w-[500px] justify-center">
            <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-slate-950 ring-1 ring-slate-900/10 dark:bg-white/[0.07] dark:text-slate-200 dark:ring-white/10">
              <span className="text-optical-centre">{me.timeLabel}</span>
            </span>
          </At>
        ) : null}
      </Frame>
    </OrbitField>
  );
}
