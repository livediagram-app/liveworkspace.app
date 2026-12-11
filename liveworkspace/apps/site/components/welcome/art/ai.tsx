'use client';

// Your AI: built-in AI or the person's own key, the chosen one lit from the prism. Part of the welcome's stage
// (../art.tsx).

import { KeyIcon, LockIcon, SparkIcon } from '../icons';
import { At, Beams, Halo, Prism, Satellite, StageLabel, type BeamSpec } from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, Frame } from './frame';

export function AiArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 76 : CY;
  const own = me.ai.own;
  const lime = { light: '#65a30d', dark: '#a3e635' };
  const amber = { light: '#d97706', dark: '#f59e0b' };
  const grey = { light: '#94a3b8', dark: '#94a3b8' };
  const side = phone ? 112 : 320;
  const drop = phone ? 92 : 90;
  const size = phone ? 76 : 120;
  const beams: BeamSpec[] = [
    {
      x0: cx - 20,
      y0: cy + 20,
      x1: cx - side + (phone ? 10 : 20),
      y1: cy + drop,
      color: own ? grey : lime,
      w0: 4,
      w1: phone ? 34 : 70,
      opacity: own ? 0.15 : 0.5,
      darkOpacity: own ? 0.2 : 0.65,
    },
    {
      x0: cx + 20,
      y0: cy + 20,
      x1: cx + side - (phone ? 10 : 20),
      y1: cy + drop,
      color: own ? amber : grey,
      w0: 4,
      w1: phone ? 34 : 70,
      opacity: own ? 0.5 : 0.15,
      darkOpacity: own ? 0.65 : 0.2,
    },
  ];
  const sats = [
    {
      x: cx - side,
      icon: <SparkIcon size={phone ? 28 : 40} strokeWidth={1.8} />,
      color: '#84cc16',
      on: !own,
      title: 'Built-in AI',
      sub: 'Included · daily allowance',
    },
    {
      x: cx + side,
      icon: <KeyIcon size={phone ? 28 : 40} strokeWidth={1.8} />,
      color: '#f59e0b',
      on: own,
      title: 'Your own key',
      sub: 'Anthropic or OpenAI',
    },
  ];
  return (
    <Frame width={w} height={h}>
      <Halo
        x={cx}
        y={cy}
        r={phone ? 120 : 200}
        color={{ light: '#65a30d', dark: '#84cc16' }}
        alpha={0.16}
        darkAlpha={0.25}
      />
      <Beams id={phone ? 'wl-ai-p' : 'wl-ai'} beams={beams} width={w} height={h} />
      <Prism app={null} size={phone ? 92 : 140} x={cx} y={cy - 10} />
      {sats.map((s) => (
        <div key={s.title}>
          <At x={s.x - size / 2} y={cy + drop - size / 2 + (phone ? 4 : 0)}>
            <Satellite size={size} color={s.color} lit={s.on}>
              <span
                className={
                  s.on
                    ? s.color === '#84cc16'
                      ? 'text-lime-700 dark:text-lime-300'
                      : 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-400 dark:text-slate-500'
                }
              >
                {s.icon}
              </span>
            </Satellite>
          </At>
          {!phone ? (
            <At
              x={s.x - 100}
              y={cy + drop + size / 2 + 12}
              className="flex w-[200px] justify-center"
            >
              <StageLabel title={s.title} sub={s.sub} />
            </At>
          ) : null}
        </div>
      ))}
      {me.ai.saved ? (
        <At x={cx + side + size / 2 - 14} y={cy + drop - size / 2 - 6}>
          <span className="flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg dark:bg-emerald-500">
            <LockIcon size={15} strokeWidth={2.2} />
          </span>
        </At>
      ) : null}
    </Frame>
  );
}
