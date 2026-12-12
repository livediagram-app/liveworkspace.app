'use client';

// Start: the chosen app's prism raised and lit with its starting point, the others beside it, each a button picking it;
// a new pick rises and grows into place over `long`. Part of the welcome's stage (../art.tsx).

import type { BrandApp } from '@liveworkspace/brand';
import { appGlow, At, Beams, Cursor, Halo, Prism, StageLabel, WELCOME_APPS } from '../stage-parts';
import { type ArtItems, type ArtState, W, H, CY, PW, PH, PCX, ArtButton, Frame } from './frame';

const START_XS = [70, 240, 410, 590, 760, 930];
const BIG = 120;
const SMALL = 84;

export function StartArt({
  me,
  phone,
  items = {},
}: {
  me: ArtState;
  phone: boolean;
  items?: ArtItems;
}) {
  const chosen = me.start.app;
  const interactive = WELCOME_APPS.some((a) => items[a]);
  const label = interactive ? 'Where to start, in the picture' : undefined;
  if (phone) {
    const others = WELCOME_APPS.filter((a) => a !== chosen);
    return (
      <Frame width={PW} height={PH} label={label}>
        <div aria-hidden>
          <Halo x={PCX} y={84} r={120} color={appGlow(chosen)} alpha={0.3} darkAlpha={0.45} />
          <At key={chosen} x={PCX - 56} y={18} className="wl-pop">
            <Prism app={chosen} size={112} />
          </At>
          <At x={PCX - 120} y={140} className="flex w-[240px] justify-center">
            <StageLabel title={me.start.label} sub={chosen} />
          </At>
        </div>
        {others.map((app, k) => (
          <At key={app} x={PCX - 120 + k * 60 - 22} y={214 - 22} className="wl-ease">
            <ArtButton item={items[app]} size={44}>
              <Prism app={app} size={34} className="opacity-70" />
            </ArtButton>
          </At>
        ))}
      </Frame>
    );
  }
  return (
    <Frame width={W} height={H} label={label}>
      {WELCOME_APPS.map((app, k) => {
        const x = START_XS[k]!;
        const picked = app === chosen;
        // Drawn at the raised size and scaled down when not picked, so a new pick grows (a transform) rather than
        // being laid out again.
        const top = CY - 30;
        const centre = picked ? top + BIG / 2 : CY + 30 + SMALL / 2;
        // Scaled about its centre, so only the drop between the two centres moves it.
        const transform = picked
          ? 'translateY(0) scale(1)'
          : `translateY(${centre - (top + BIG / 2)}px) scale(${SMALL / BIG})`;
        return (
          <div key={app}>
            <div aria-hidden>
              <Halo
                x={x}
                y={centre}
                r={picked ? 90 : 60}
                color={appGlow(app)}
                alpha={picked ? 0.45 : 0.22}
              />
              <div className="wl-ease" style={{ opacity: picked ? 1 : 0 }}>
                <Beams
                  id={`wl-start-${app}`}
                  beams={[
                    {
                      x0: x,
                      y0: top + BIG + 10,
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
              </div>
              <At
                x={x - 80}
                y={picked ? top + BIG + 14 : CY + 30 + SMALL + 14}
                className="wl-ease flex w-40 justify-center"
              >
                <StageLabel title={startLabelFor(app)} sub={app} />
              </At>
            </div>
            <At x={x - BIG / 2} y={top} className="wl-ease" style={{ transform }}>
              <ArtButton item={items[app]} size={BIG}>
                <Prism app={app} size={BIG} />
              </ArtButton>
            </At>
          </div>
        );
      })}
      <At
        aria-hidden
        x={START_XS[WELCOME_APPS.indexOf(chosen)]! + 36}
        y={CY + 14}
        className="wl-ease"
        style={{ zIndex: 4 }}
      >
        <Cursor fill={me.colour.deep} size={24} />
      </At>
    </Frame>
  );
}

/** The starting point each app offers on the Start step: its Home hero's first kind of work, named as the template it
 *  makes (the kind's `makes`, opened by StartStep's `startQuery`). */
export const START_KINDS: Record<BrandApp, { label: string; kind: string }> = {
  livediagram: { label: 'Flowchart', kind: 'flowchart' },
  liveplanner: { label: 'Kanban Board', kind: 'board' },
  livedocuments: { label: 'Slide Deck', kind: 'slide-deck' },
  livedesign: { label: 'Logo Design', kind: 'logo' },
  livehuddle: { label: 'Virtual Office', kind: 'virtual-office' },
  liveknowledge: { label: 'Company Wiki', kind: 'company-knowledgebase' },
};

export const startLabelFor = (app: BrandApp) => START_KINDS[app].label;
