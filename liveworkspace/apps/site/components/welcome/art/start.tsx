'use client';

// Start: the chosen app's prism with its starting point, the others beside it. Part of the welcome's stage
// (../art.tsx).

import type { BrandApp } from '@liveworkspace/brand';
import { appGlow, At, Beams, Cursor, Halo, Prism, StageLabel, WELCOME_APPS } from '../stage-parts';
import { type ArtState, W, H, CY, PW, PH, PCX, Frame } from './frame';

export function StartArt({ me, phone }: { me: ArtState; phone: boolean }) {
  const chosen = me.start.app;
  if (phone) {
    const others = WELCOME_APPS.filter((a) => a !== chosen);
    return (
      <Frame width={PW} height={PH}>
        <Halo x={PCX} y={84} r={120} color={appGlow(chosen)} alpha={0.3} darkAlpha={0.45} />
        <Prism app={chosen} size={112} x={PCX} y={74} className="wl-rise" />
        <At x={PCX - 120} y={140} className="flex w-[240px] justify-center">
          <StageLabel title={me.start.label} sub={chosen} />
        </At>
        {others.map((app, k) => (
          <Prism
            key={app}
            app={app}
            size={34}
            x={PCX - 120 + k * 60}
            y={214}
            className="opacity-70"
          />
        ))}
      </Frame>
    );
  }
  const xs = [70, 240, 410, 590, 760, 930];
  return (
    <Frame width={W} height={H}>
      {WELCOME_APPS.map((app, k) => {
        const x = xs[k]!;
        const picked = app === chosen;
        const size = picked ? 120 : 84;
        const y = picked ? CY - 30 : CY + 30;
        return (
          <div key={app} className="wl-ease">
            <Halo
              x={x}
              y={y + size / 2}
              r={picked ? 90 : 60}
              color={appGlow(app)}
              alpha={picked ? 0.45 : 0.22}
            />
            {picked ? (
              <Beams
                id={`wl-start-${app}`}
                beams={[
                  {
                    x0: x,
                    y0: y + size + 10,
                    x1: x,
                    y1: H,
                    color: appGlow(app),
                    w0: 30,
                    w1: 60,
                    opacity: 0.3,
                    darkOpacity: 0.35,
                  },
                ]}
                width={W}
                height={H}
              />
            ) : null}
            <Prism app={app} size={size} x={x} y={y + size / 2} />
            <At x={x - 80} y={y + size + 14} className="flex w-40 justify-center">
              <StageLabel title={startLabelFor(app)} sub={app} />
            </At>
          </div>
        );
      })}
      <At x={xs[WELCOME_APPS.indexOf(chosen)]! + 36} y={CY + 14}>
        <Cursor fill={me.colour.deep} size={24} />
      </At>
    </Frame>
  );
}

/** The starting point each app offers on the Start step: its Home hero's first kind of work. */
export const START_KINDS: Record<BrandApp, { label: string; kind: string }> = {
  livediagram: { label: 'Flowchart', kind: 'flowchart' },
  liveplanner: { label: 'Board', kind: 'board' },
  livedocuments: { label: 'Slide Deck', kind: 'slide-deck' },
  livedesign: { label: 'Logo', kind: 'logo' },
  livehuddle: { label: 'Virtual Office', kind: 'virtual-office' },
  liveknowledge: { label: 'Company Wiki', kind: 'company-knowledgebase' },
};

export const startLabelFor = (app: BrandApp) => START_KINDS[app].label;
