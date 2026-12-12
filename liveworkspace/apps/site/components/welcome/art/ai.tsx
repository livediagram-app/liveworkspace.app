'use client';

// Your AI: built-in AI or the person's own key either side of the prism, and No AI under it, the chosen one lit from
// the prism, each a button picking it. The beams and the lit ring ease to a new choice; with No AI both beams go grey
// and only No AI's ring is lit. Part of the welcome's stage (../art.tsx).

import { KeyIcon, LockIcon, NoAiIcon, SparkIcon } from '../icons';
import { At, Beams, Halo, Prism, Satellite, StageLabel, type BeamSpec } from '../stage-parts';
import { type ArtItems, type ArtState, W, H, CX, CY, PW, PH, PCX, ArtButton, Frame } from './frame';

export function AiArt({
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
  const cy = phone ? 76 : CY;
  const { own, off } = me.ai;
  const builtIn = !own && !off;
  const lime = { light: '#65a30d', dark: '#a3e635' };
  const amber = { light: '#d97706', dark: '#f59e0b' };
  const grey = { light: '#94a3b8', dark: '#94a3b8' };
  const side = phone ? 112 : 320;
  const drop = phone ? 92 : 90;
  const size = phone ? 76 : 120;
  // No AI sits under the prism, between the two, a little lower and smaller: the choice of none.
  const offDrop = phone ? 112 : 138;
  const offSize = phone ? 60 : 96;
  const beams: BeamSpec[] = [
    {
      x0: cx - 20,
      y0: cy + 20,
      x1: cx - side + (phone ? 10 : 20),
      y1: cy + drop,
      color: builtIn ? lime : grey,
      w0: 4,
      w1: phone ? 34 : 70,
      opacity: builtIn ? 0.5 : 0.15,
      darkOpacity: builtIn ? 0.65 : 0.2,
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
      key: 'built-in',
      x: cx - side,
      y: cy + drop,
      size,
      icon: <SparkIcon size={phone ? 28 : 40} strokeWidth={1.8} />,
      color: '#84cc16',
      tone: 'text-lime-700 dark:text-lime-300',
      on: builtIn,
      title: 'Built-in AI',
      sub: 'Included · daily allowance',
    },
    {
      key: 'own',
      x: cx + side,
      y: cy + drop,
      size,
      icon: <KeyIcon size={phone ? 28 : 40} strokeWidth={1.8} />,
      color: '#f59e0b',
      tone: 'text-amber-700 dark:text-amber-300',
      on: own,
      title: 'Your own key',
      sub: 'Anthropic or OpenAI',
    },
    {
      key: 'off',
      x: cx,
      y: cy + offDrop,
      size: offSize,
      icon: <NoAiIcon size={phone ? 24 : 34} strokeWidth={1.8} />,
      color: '#64748b',
      tone: 'text-slate-700 dark:text-slate-200',
      on: off,
      title: 'No AI',
      sub: 'Hidden in every app',
    },
  ];
  const interactive = sats.some((s) => items[s.key]);
  return (
    <Frame width={w} height={h} label={interactive ? 'Your AI, in the picture' : undefined}>
      <div aria-hidden>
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
        {!phone
          ? sats.map((s) => (
              <At
                key={s.key}
                x={s.x - 100}
                y={s.y + s.size / 2 + 12}
                className="flex w-[200px] justify-center"
              >
                <StageLabel title={s.title} sub={s.sub} />
              </At>
            ))
          : null}
      </div>
      {sats.map((s) => {
        const box = Math.max(s.size, 44);
        return (
          <At key={s.key} x={s.x - box / 2} y={s.y - box / 2 + (phone ? 4 : 0)}>
            <ArtButton item={items[s.key]} size={s.size}>
              <Satellite size={s.size} color={s.color} lit={s.on}>
                <span className={`wl-ease ${s.on ? s.tone : 'text-slate-400 dark:text-slate-500'}`}>
                  {s.icon}
                </span>
              </Satellite>
            </ArtButton>
          </At>
        );
      })}
      {me.ai.saved ? (
        <At aria-hidden x={cx + side + size / 2 - 14} y={cy + drop - size / 2 - 6}>
          <span className="wl-pop flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg dark:bg-emerald-500">
            <LockIcon size={15} strokeWidth={2.2} />
          </span>
        </At>
      ) : null}
    </Frame>
  );
}
