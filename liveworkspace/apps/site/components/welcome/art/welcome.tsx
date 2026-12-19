'use client';

// The Welcome and the finish: every app's prism around the brand's, lit in turn. Part of the welcome's stage
// (../art.tsx).

import {
  appGlow,
  At,
  Beams,
  Cursor,
  Halo,
  Prism,
  WELCOME_APPS,
  type BeamSpec,
} from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, SLATE, Frame, AppLabel } from './frame';

/** `n` spots spread evenly from `left` to `right` on an arc that sags from `ends` at either side to `middle` between. */
function arc(
  n: number,
  left: number,
  right: number,
  ends: number,
  middle: number,
): [number, number][] {
  return Array.from({ length: n }, (_, k) => {
    const t = n === 1 ? 0.5 : k / (n - 1);
    return [left + (right - left) * t, ends + (middle - ends) * (1 - (2 * t - 1) ** 2)];
  });
}

const WELCOME_SPOTS = arc(WELCOME_APPS.length, 90, 910, 300, 368);

export function WelcomeArt() {
  const beams: BeamSpec[] = WELCOME_APPS.map((app, i) => ({
    x0: CX,
    y0: CY + 10,
    x1: WELCOME_SPOTS[i]![0],
    y1: WELCOME_SPOTS[i]![1],
    color: appGlow(app),
    w0: 3,
    w1: 34,
    opacity: 0.45,
    darkOpacity: 0.7,
    order: i,
  }));
  return (
    <Frame width={W} height={H}>
      <Halo x={CX} y={CY} r={230} color={SLATE} alpha={0.2} darkAlpha={0.28} />
      <Beams id="wl-welcome" beams={beams} width={W} height={H} sweep />
      <Prism app={null} size={210} x={CX} y={CY - 40} className="wl-rise" />
      {WELCOME_APPS.map((app, i) => {
        const [x, y] = WELCOME_SPOTS[i]!;
        return (
          <div key={app} className="wl-bloom" style={{ '--wl-i': i } as React.CSSProperties}>
            <Halo x={x} y={y} r={60} color={appGlow(app)} />
            <At x={x - 50} y={y - 34} className="flex w-[100px] flex-col items-center gap-2">
              <Prism app={app} size={60} />
              <AppLabel app={app} />
            </At>
          </div>
        );
      })}
    </Frame>
  );
}

export function WelcomePhone() {
  // An arc of the apps under the prism, no words: the heading names them.
  const spots = arc(WELCOME_APPS.length, 40, 310, 176, 218);
  const beams: BeamSpec[] = WELCOME_APPS.map((app, i) => ({
    x0: PCX,
    y0: 104,
    x1: spots[i]![0],
    y1: spots[i]![1],
    color: appGlow(app),
    w0: 2,
    w1: 18,
    order: i,
  }));
  return (
    <Frame width={PW} height={PH}>
      <Halo x={PCX} y={86} r={130} color={SLATE} alpha={0.2} darkAlpha={0.3} />
      <Beams id="wl-welcome-p" beams={beams} width={PW} height={PH} sweep />
      <Prism app={null} size={124} x={PCX} y={78} className="wl-rise" />
      {WELCOME_APPS.map((app, i) => (
        <div key={app} className="wl-bloom" style={{ '--wl-i': i } as React.CSSProperties}>
          <Halo x={spots[i]![0]} y={spots[i]![1]} r={32} color={appGlow(app)} />
          <Prism app={app} size={40} x={spots[i]![0]} y={spots[i]![1]} />
        </div>
      ))}
    </Frame>
  );
}

export function FinishArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 112 : CY;
  const rx = phone ? 140 : 330;
  const ry = phone ? 92 : 150;
  const size = phone ? 40 : 60;
  const spots = WELCOME_APPS.map((_, k) => {
    const angle = ((-90 + (k * 360) / WELCOME_APPS.length) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + 20 + ry * Math.sin(angle)] as const;
  });
  const beams: BeamSpec[] = WELCOME_APPS.map((app, i) => ({
    x0: spots[i]![0],
    y0: spots[i]![1],
    x1: cx,
    y1: cy + 10,
    color: appGlow(app),
    w0: phone ? 14 : 26,
    w1: 3,
    opacity: 0.4,
    darkOpacity: 0.6,
    order: i,
    inward: true,
  }));
  return (
    <Frame width={w} height={h}>
      <Halo x={cx} y={cy} r={phone ? 150 : 300} color="#8b5cf6" alpha={0.16} darkAlpha={0.3} />
      <Beams id={phone ? 'wl-finish-p' : 'wl-finish'} beams={beams} width={w} height={h} sweep />
      {WELCOME_APPS.map((app, i) => (
        <Prism key={app} app={app} size={size} x={spots[i]![0]} y={spots[i]![1]} />
      ))}
      <Prism app={null} size={phone ? 100 : 180} x={cx} y={cy - 10} className="wl-turn" />
      <At x={cx + (phone ? 40 : 80)} y={cy + (phone ? 36 : 80)}>
        <Cursor fill={me.colour.deep} name={me.displayName} size={phone ? 22 : 28} />
      </At>
    </Frame>
  );
}
