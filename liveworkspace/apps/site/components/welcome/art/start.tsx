'use client';

// Start: the chosen app's prism raised and lit with its starting point, the others beside it, each a button picking it;
// a new pick rises and grows into place over `long`. Part of the welcome's stage (../art.tsx).

import type { BrandApp } from '@liveworkspace/brand';
import { appGlow, At, Beams, Halo, Prism, StageLabel, WELCOME_APPS } from '../stage-parts';
import { type ArtItems, type ArtState, W, H, CY, PW, PH, PCX, ArtButton, Frame } from './frame';

// The apps' centres across the frame, evenly from 70 to 930.
const START_XS = WELCOME_APPS.map((_, k) => 70 + (860 * k) / Math.max(1, WELCOME_APPS.length - 1));
// On a phone, the row's step: 60 apart where they fit, closer where they do not, each button as wide as its step.
const PHONE_STEP = Math.min(60, Math.floor((PW - 52) / Math.max(1, WELCOME_APPS.length - 1)));
const PHONE_BUTTON = Math.min(52, PHONE_STEP);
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
  // The app chosen at the top, or none (owner, 2026-12-12): nothing is raised until one is.
  const chosen = me.start.focus ?? null;
  const interactive = WELCOME_APPS.some((a) => items[a]);
  const label = interactive ? 'Where to start, in the picture' : undefined;
  if (phone) {
    // A row of every app, the chosen one lit.
    return (
      <Frame width={PW} height={PH} label={label}>
        {chosen ? (
          <div aria-hidden>
            <Halo x={PCX} y={110} r={120} color={appGlow(chosen)} alpha={0.3} darkAlpha={0.45} />
          </div>
        ) : null}
        {WELCOME_APPS.map((app, k) => {
          const x = PCX + (k - (WELCOME_APPS.length - 1) / 2) * PHONE_STEP;
          const picked = app === chosen;
          return (
            <div key={app}>
              <At x={x - PHONE_BUTTON / 2} y={84} className="wl-ease">
                <ArtButton item={items[app]} size={PHONE_BUTTON}>
                  <Prism
                    app={app}
                    size={picked ? 48 : 38}
                    className={picked || !chosen ? '' : 'opacity-60'}
                  />
                </ArtButton>
              </At>
            </div>
          );
        })}
        {chosen ? (
          <At x={PCX - 120} y={150} className="flex w-[240px] justify-center" aria-hidden>
            <StageLabel title={chosen} />
          </At>
        ) : null}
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
                {/* The app's name alone (owner, 2026-12-12): its templates are below. */}
                <StageLabel title={app} />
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
  livesites: { label: 'Website', kind: 'website' },
  livepeople: { label: 'Direct Report', kind: 'direct-report' },
};

export const startLabelFor = (app: BrandApp) => START_KINDS[app].label;
