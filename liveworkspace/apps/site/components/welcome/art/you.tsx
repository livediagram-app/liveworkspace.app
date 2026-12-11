'use client';

// You: the person's avatar in their colour, the other presence colours in orbit, and their time. Part of the welcome's
// stage (../art.tsx).

import { PRESENCE_COLOURS } from '@liveworkspace/settings/presence';
import { CheckIcon } from '../icons';
import { At, Cursor, Halo, Orbit, tint } from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, Frame } from './frame';

function Orbs({
  me,
  cx,
  cy,
  rx,
  ry,
  big,
  small,
}: {
  me: ArtState;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  big: number;
  small: number;
}) {
  return (
    <>
      {PRESENCE_COLOURS.map((c, k) => {
        const angle = ((-24 + k * 36) * Math.PI) / 180;
        const depth = (Math.sin(angle) + 1) / 2;
        const picked = c.value === me.colour.value;
        const size = picked ? big : Math.round(small + small * 0.8 * depth);
        const x = cx + rx * Math.cos(angle);
        const y = cy + ry * Math.sin(angle);
        return (
          <At
            key={c.name}
            x={x - size / 2}
            y={y - size / 2}
            className="wl-ease"
            style={{
              zIndex: Math.sin(angle) > 0 ? 3 : 1,
              opacity: picked ? 1 : 0.55 + 0.45 * depth,
            }}
          >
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
                <CheckIcon size={Math.round(size * 0.46)} strokeWidth={3} className="text-white" />
              ) : null}
            </span>
          </At>
        );
      })}
    </>
  );
}

export function YouArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 104 : CY + 10;
  const orb = phone ? 120 : 172;
  return (
    <Frame width={w} height={h}>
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
        cx={cx}
        cy={cy}
        rx={phone ? 150 : 300}
        ry={phone ? 58 : 92}
        big={phone ? 34 : 48}
        small={phone ? 13 : 22}
      />
      <At x={cx - orb / 2} y={cy - orb / 2} style={{ zIndex: 2 }}>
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
      <At x={cx + (phone ? 40 : 70)} y={cy + (phone ? 40 : 50)} style={{ zIndex: 4 }}>
        <Cursor fill={me.colour.deep} name={me.displayName} size={phone ? 24 : 30} />
      </At>
      {me.timeLabel && !phone ? (
        <At x={cx - 250} y={cy + 150} className="flex w-[500px] justify-center">
          <span className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-slate-950 ring-1 ring-slate-900/10 dark:bg-white/[0.07] dark:text-slate-200 dark:ring-white/10">
            <span className="text-optical-centre">{me.timeLabel}</span>
          </span>
        </At>
      ) : null}
    </Frame>
  );
}
