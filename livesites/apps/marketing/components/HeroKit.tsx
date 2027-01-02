import {
  lucideLock,
  lucideMonitor,
  lucideSmartphone,
  lucideTablet,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import type { CSSProperties, ReactNode } from 'react';

// The hero's site kit (docs/specs/019-marketing/marketing-site.md "Brought up to the other apps' standard"): four
// pieces of a site, laid on the band either side of the copy the way livediagram hangs sticky notes on its
// whiteboard. A palette with a locked swatch, a type pairing, the device switch and a Published badge, each a
// small card in the hero's chip colours, so they read in light and dark. From `xl` only, where the copy leaves
// room either side; below that they would meet the headline. The Published badge waits for `2xl`: nearer, it
// crowds the headline's end and the connector's curve. Decoration only, hidden from assistive tech.
// They settle in on load and then bob slowly (app/hero-animations.css, .hero-kit); reduced motion keeps them still.

const LockGlyph = lucideGlyph(lucideLock, 10);
const MonitorGlyph = lucideGlyph(lucideMonitor, 13);
const TabletGlyph = lucideGlyph(lucideTablet, 13);
const PhoneGlyph = lucideGlyph(lucideSmartphone, 13);

const CARD =
  'hero-kit absolute rounded-2xl border border-(--hero-chip-border) bg-(--hero-chip-bg) p-3 text-(--hero-chip-text) shadow-[0_18px_40px_-22px_var(--hero-card-shadow)]';
const LABEL = 'text-[10px] font-semibold uppercase tracking-wider text-(--hero-muted)';

// Harbour & Hearth's palette, as Style shows it: the locked crust brown first.
const SWATCHES = ['#9a3412', '#f5efe6', '#3f6212', '#1c1917', '#f59e0b'] as const;

function Piece({
  place,
  tilt,
  delay,
  children,
}: {
  place: string;
  tilt: number;
  delay: number;
  children: ReactNode;
}) {
  const style = { '--kit-tilt': `${tilt}deg`, '--kit-delay': `${delay}ms` } as CSSProperties;
  return (
    <div className={`${CARD} ${place}`} style={style}>
      {children}
    </div>
  );
}

export function HeroKit() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden xl:block">
      <Piece place="left-[calc(50%-36rem)] top-14 w-44" tilt={-5} delay={200}>
        <p className={LABEL}>Palette</p>
        <div className="mt-2 flex gap-1.5">
          {SWATCHES.map((c, i) => (
            <span
              key={c}
              className="relative flex h-6 w-6 items-center justify-center rounded-full ring-1 ring-black/10 dark:ring-white/25"
              style={{ background: c }}
            >
              {i === 0 ? (
                <span className="text-white">
                  <LockGlyph />
                </span>
              ) : null}
            </span>
          ))}
        </div>
      </Piece>
      <Piece place="left-[calc(50%-34rem)] top-56 w-40" tilt={4} delay={420}>
        <p className={LABEL}>Type</p>
        <p className="mt-1 font-serif text-4xl leading-none font-semibold tracking-tight">Aa</p>
        <p className="mt-2 text-[11px] leading-tight text-(--hero-muted)">
          Fraunces headings
          <br />
          Inter for the words
        </p>
      </Piece>
      <Piece place="right-[calc(50%-35rem)] top-14" tilt={4} delay={320}>
        <p className={LABEL}>Device</p>
        <div className="mt-2 flex gap-1 rounded-lg bg-(--hero-thumb) p-1">
          <span className="flex h-7 w-8 items-center justify-center rounded-md text-(--hero-muted)">
            <MonitorGlyph />
          </span>
          <span className="flex h-7 w-8 items-center justify-center rounded-md text-(--hero-muted)">
            <TabletGlyph />
          </span>
          <span className="flex h-7 w-8 items-center justify-center rounded-md bg-(--hero-chip-bg) text-(--hero-icon) shadow-xs">
            <PhoneGlyph />
          </span>
        </div>
      </Piece>
      <Piece
        place="right-[calc(50%-34.5rem)] top-40 w-[13.5rem] max-2xl:hidden"
        tilt={-3}
        delay={540}
      >
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Published
        </p>
        <p className="mt-1.5 truncate rounded-md bg-(--hero-thumb) px-2 py-1 font-mono text-[10px] text-(--hero-link)">
          livesites.app/live/northwind
        </p>
      </Piece>
    </div>
  );
}
