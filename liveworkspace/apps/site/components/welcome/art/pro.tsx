'use client';

// Pro (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", step 6): the prism wearing the Pro badge, the
// four biggest steps up Pro gives over Free orbiting it, each lit, with its title under it. Decorative: the dock lists
// the same four in words. Part of the welcome's stage (../art.tsx).

import { proHighlights, type ProHighlight } from '@liveworkspace/subscription';
import { GlobeIcon, HistoryIcon, ImageIcon, SparkIcon } from '../icons';
import { At, Halo, Orbit, Prism, Satellite, StageLabel } from '../stage-parts';
import { type ArtState, W, H, CX, CY, PW, PH, PCX, Frame } from './frame';
import { OrbitField, Orbiter, type Hub, type Ring } from './orbit';

/** Each highlight's place round the ring and its colour: a quarter of a lap apart. */
const PLACES: Record<ProHighlight['key'], { angle: number; color: string; tone: string }> = {
  history: { angle: 200, color: '#0ea5e9', tone: 'text-sky-700 dark:text-sky-300' },
  ai: { angle: 290, color: '#a855f7', tone: 'text-purple-700 dark:text-purple-300' },
  storage: { angle: 20, color: '#f59e0b', tone: 'text-amber-700 dark:text-amber-300' },
  publish: { angle: 110, color: '#10b981', tone: 'text-emerald-700 dark:text-emerald-300' },
};

/** A lap in 80 seconds, its own pace beside Your AI's. */
export const PRO_LAP_S = 80;

export function ProIcon({ kind, size }: { kind: ProHighlight['key']; size: number }) {
  const p = { size, strokeWidth: 1.8 };
  if (kind === 'history') return <HistoryIcon {...p} />;
  if (kind === 'ai') return <SparkIcon {...p} />;
  if (kind === 'storage') return <ImageIcon {...p} />;
  return <GlobeIcon {...p} />;
}

export function ProArt({ phone }: { me: ArtState; phone: boolean }) {
  const w = phone ? PW : W;
  const h = phone ? PH : H;
  const cx = phone ? PCX : CX;
  const cy = phone ? 92 : CY;
  const ring: Ring = {
    cx,
    cy: cy + 20,
    rx: phone ? 140 : 330,
    ry: phone ? 72 : 110,
    tilt: 6,
    lap: PRO_LAP_S,
    dir: 1,
  };
  const prism = phone ? 104 : 150;
  const hub: Hub = { x: cx, y: cy - 8, half: prism / 2 };
  const size = phone ? 56 : 80;
  const glyph = phone ? 24 : 32;
  return (
    <OrbitField phone={phone}>
      <Frame width={w} height={h}>
        <div aria-hidden>
          <Halo
            x={cx}
            y={cy + 10}
            r={phone ? 130 : 220}
            color={{ light: '#7c3aed', dark: '#a78bfa' }}
            alpha={0.16}
            darkAlpha={0.26}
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
            <Orbit cx={cx} cy={cy + 20} rx={210} ry={70} rotate={-8} width={w} height={h} faint />
          ) : null}
          <At x={cx - prism / 2} y={cy - 8 - prism / 2} style={{ zIndex: 2 }}>
            <Prism app={null} size={prism} />
          </At>
          {/* The Pro badge on the prism, as Pro is worn everywhere else: a dark pill, its word in caps. */}
          <At
            x={cx - (phone ? 22 : 30)}
            y={cy - 8 + prism / 2 + (phone ? 6 : 12)}
            style={{ zIndex: 4 }}
          >
            <span
              className={`wl-pop flex items-center justify-center rounded-full bg-slate-950 font-bold uppercase tracking-[0.08em] text-white shadow-lg ring-1 ring-white/20 dark:bg-white dark:text-slate-950 ${
                phone ? 'h-6 w-11 text-[11px]' : 'h-8 w-[60px] text-[13px]'
              }`}
            >
              <span className="text-optical-centre">Pro</span>
            </span>
          </At>
        </div>
        {proHighlights('pro').map((f) => {
          const place = PLACES[f.key];
          return (
            <Orbiter
              key={f.key}
              ring={ring}
              angle={place.angle}
              hub={hub}
              label={
                phone ? undefined : (
                  <At x={-100} y={size / 2 + 8} className="flex w-[200px] justify-center">
                    <StageLabel title={f.title} />
                  </At>
                )
              }
            >
              <At x={-size / 2} y={-size / 2}>
                <Satellite size={size} color={place.color} lit>
                  <span className={`wl-ease ${place.tone}`}>
                    <ProIcon kind={f.key} size={glyph} />
                  </span>
                </Satellite>
              </At>
            </Orbiter>
          );
        })}
      </Frame>
    </OrbitField>
  );
}
