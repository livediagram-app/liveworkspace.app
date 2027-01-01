import type { ScreenBox } from '@liveworkspace/help-site/art/scenes/supported-devices';
import { Banner, Card, Face, Lines, Mark, T } from '../illustrations/kit';

export const SCREEN_W = 376;
export const SCREEN_H = 204;

/** A person's file, laid out as the editor lays it out: header, banner, records, side cards and the views. */
export function PersonScreen() {
  return (
    <g>
      <rect
        width={SCREEN_W}
        height={SCREEN_H}
        rx={8}
        className="fill-slate-50 stroke-slate-200"
        strokeWidth={1}
      />
      <path
        d={`M0 22 V8 Q0 0 8 0 H${SCREEN_W - 8} Q${SCREEN_W} 0 ${SCREEN_W} 8 V22 Z`}
        className="fill-white"
      />
      <T x={12} y={11.5} size={9} bold tone="accent">
        livepeople
      </T>
      <T x={SCREEN_W / 2} y={11.5} size={8.6} bold anchor="middle">
        Priya Nair
      </T>
      <T x={SCREEN_W - 12} y={11.5} size={8} anchor="end">
        Share
      </T>
      <Banner x={10} y={28} w={SCREEN_W - 20} h={58} />
      <path d="M24 96 V174" className="stroke-brand-300" strokeWidth={1.3} />
      <Mark cx={24} cy={110} kind="catchup" />
      <Card x={42} y={95} w={206} h={34}>
        <Face cx={60} cy={112} r={9} mood="Good" />
        <Lines x={76} y={107} widths={[150, 104]} />
      </Card>
      <Mark cx={24} cy={152} kind="performance" />
      <Card x={42} y={137} w={206} h={34}>
        <Lines x={54} y={149} widths={[170, 120]} />
      </Card>
      <Card x={258} y={95} w={108} h={34}>
        <Lines x={268} y={107} widths={[84, 60]} />
      </Card>
      <Card x={258} y={137} w={108} h={34}>
        <Lines x={268} y={149} widths={[76, 88]} />
      </Card>
      <path
        d={`M0 180 H${SCREEN_W} V196 Q${SCREEN_W} ${SCREEN_H} ${SCREEN_W - 8} ${SCREEN_H} H8 Q0 ${SCREEN_H} 0 196 Z`}
        className="fill-slate-200"
      />
      <path
        d={`M12 ${SCREEN_H} V188 Q12 184 16 184 H60 Q64 184 64 188 V${SCREEN_H} Z`}
        className="fill-white"
      />
      <T x={38} y={194.5} size={8} bold anchor="middle" tone="accent">
        Timeline
      </T>
      <T x={84} y={194.5} size={8} anchor="middle">
        Year
      </T>
      <T x={120} y={194.5} size={8} anchor="middle">
        Actions
      </T>
      <T x={164} y={194.5} size={8} anchor="middle">
        Journeys
      </T>
      <T x={216} y={194.5} size={8} anchor="middle">
        Performance
      </T>
    </g>
  );
}

/** The same screen scaled whole into a device's. */
export function FittedScreen({ x, y, w, h }: ScreenBox) {
  const k = Math.min(w / SCREEN_W, h / SCREEN_H);
  return (
    <g
      transform={`translate(${x + (w - SCREEN_W * k) / 2} ${y + (h - SCREEN_H * k) / 2}) scale(${k})`}
    >
      <PersonScreen />
    </g>
  );
}
