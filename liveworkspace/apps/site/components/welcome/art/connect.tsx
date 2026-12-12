'use client';

// Connect: Drive, Google and notifications as satellites orbiting the prism, each lit (and beamed to) once on, each a
// button doing what its tile does. Part of the welcome's stage (../art.tsx).

import { BellIcon, DriveMark, GoogleMark } from '../icons';
import { At, FollowBeam, Halo, Orbit, Prism, Satellite, StageLabel } from '../stage-parts';
import { type ArtItems, type ArtState, W, H, CX, CY, PW, PH, PCX, ArtButton, Frame } from './frame';
import { OrbitField, Orbiter, type Hub, type Ring } from './orbit';

/** The three, a third of a lap apart so they never meet: Drive on the left, Google up on the right, notifications in
 *  front. */
export const CONNECT_ITEMS = [
  {
    key: 'drive',
    angle: 200,
    title: 'Google Drive',
    sub: 'Mirror all your work',
    color: '#0ea5e9',
  },
  {
    key: 'google',
    angle: 320,
    title: 'Google sign-in',
    sub: 'One-click sign-in',
    color: '#4285f4',
  },
  {
    key: 'push',
    angle: 80,
    title: 'Notifications',
    sub: 'Mentions and replies',
    color: '#8b5cf6',
  },
] as const;

/** A lap a minute. */
export const CONNECT_LAP_S = 60;

export function ConnectArt({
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
  const cy = phone ? 92 : CY;
  const ring: Ring = {
    cx,
    cy: cy + 20,
    rx: phone ? 140 : 330,
    ry: phone ? 72 : 110,
    tilt: -8,
    lap: CONNECT_LAP_S,
    dir: 1,
  };
  const prism = phone ? 104 : 160;
  const hub: Hub = { x: cx, y: cy - 8, half: prism / 2 };
  const size = phone ? 60 : 80;
  const glyph = (key: string) =>
    key === 'drive' ? (
      <DriveMark size={phone ? 26 : 34} />
    ) : key === 'google' ? (
      <GoogleMark size={phone ? 24 : 32} />
    ) : (
      <BellIcon size={phone ? 22 : 28} className="text-violet-700 dark:text-violet-300" />
    );
  const interactive = CONNECT_ITEMS.some((s) => items[s.key]);
  return (
    <OrbitField phone={phone}>
      <Frame width={w} height={h} label={interactive ? 'Connect, in the picture' : undefined}>
        <div aria-hidden>
          <Halo
            x={cx}
            y={cy + 10}
            r={phone ? 130 : 220}
            color="#0ea5e9"
            alpha={0.2}
            darkAlpha={0.32}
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
          {CONNECT_ITEMS.map((s) => (
            <FollowBeam
              key={s.key}
              id={`wl-connect-${phone ? 'p' : 'd'}-${s.key}`}
              ring={ring}
              angle={s.angle}
              x0={cx}
              y0={cy + 10}
              color={s.color}
              lit={me.connect[s.key]}
              width={w}
              height={h}
            />
          ))}
          <At x={cx - prism / 2} y={cy - 8 - prism / 2} style={{ zIndex: 2 }}>
            <Prism app={null} size={prism} />
          </At>
        </div>
        {CONNECT_ITEMS.map((s) => (
          <Orbiter
            key={s.key}
            ring={ring}
            angle={s.angle}
            hub={hub}
            label={
              phone ? undefined : (
                <At x={-80} y={size / 2 + 8} className="flex w-40 justify-center">
                  <StageLabel title={s.title} sub={s.sub} />
                </At>
              )
            }
          >
            <At x={-Math.max(size, 44) / 2} y={-Math.max(size, 44) / 2}>
              <ArtButton item={items[s.key]} size={size}>
                <Satellite size={size} color={s.color} lit={me.connect[s.key]}>
                  {glyph(s.key)}
                </Satellite>
              </ArtButton>
            </At>
          </Orbiter>
        ))}
      </Frame>
    </OrbitField>
  );
}
