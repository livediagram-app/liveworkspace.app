'use client';

// Connect: Drive, Google and notifications as satellites round the prism, each lit once on. Part of the welcome's stage
// (../art.tsx).

import { BellIcon, DriveMark, GoogleMark } from '../icons';
import {
  At,
  Beams,
  Halo,
  Orbit,
  Prism,
  Satellite,
  StageLabel,
  type BeamSpec,
} from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, Frame } from './frame';

export function ConnectArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 92 : CY;
  const sats = [
    {
      key: 'drive',
      at: phone ? ([56, 168] as const) : ([CX - 330, CY + 50] as const),
      glyph: <DriveMark size={phone ? 26 : 34} />,
      title: 'Google Drive',
      sub: 'Mirror all your work',
      color: '#0ea5e9',
      lit: me.connect.drive,
    },
    {
      key: 'google',
      at: phone ? ([294, 168] as const) : ([CX + 300, CY - 40] as const),
      glyph: <GoogleMark size={phone ? 24 : 32} />,
      title: 'Google sign-in',
      sub: 'One-click sign-in',
      color: '#4285f4',
      lit: me.connect.google,
    },
    {
      key: 'push',
      at: phone ? ([PCX, 206] as const) : ([CX + 170, CY + 140] as const),
      glyph: <BellIcon size={phone ? 22 : 28} className="text-violet-700 dark:text-violet-300" />,
      title: 'Notifications',
      sub: 'Mentions and replies',
      color: '#8b5cf6',
      lit: me.connect.push,
    },
  ];
  const size = phone ? 60 : 80;
  const beams: BeamSpec[] = sats
    .filter((s) => s.lit)
    .map((s) => ({ x0: cx, y0: cy + 10, x1: s.at[0], y1: s.at[1], color: s.color, w0: 3, w1: 22 }));
  return (
    <Frame width={w} height={h}>
      <Halo x={cx} y={cy + 10} r={phone ? 130 : 220} color="#0ea5e9" alpha={0.2} darkAlpha={0.32} />
      <Orbit
        cx={cx}
        cy={cy + 20}
        rx={phone ? 140 : 330}
        ry={phone ? 72 : 110}
        rotate={-8}
        width={w}
        height={h}
      />
      {!phone ? (
        <Orbit cx={cx} cy={cy + 20} rx={210} ry={70} rotate={10} width={w} height={h} faint />
      ) : null}
      <Beams id={phone ? 'wl-connect-p' : 'wl-connect'} beams={beams} width={w} height={h} />
      <Prism app={null} size={phone ? 104 : 160} x={cx} y={cy - 8} />
      {sats.map((s) => (
        <div key={s.key}>
          <At x={s.at[0] - size / 2} y={s.at[1] - size / 2}>
            <Satellite size={size} color={s.color} lit={s.lit}>
              {s.glyph}
            </Satellite>
          </At>
          {!phone ? (
            <At x={s.at[0] - 80} y={s.at[1] + size / 2 + 8} className="flex w-40 justify-center">
              <StageLabel title={s.title} sub={s.sub} />
            </At>
          ) : null}
        </div>
      ))}
    </Frame>
  );
}
