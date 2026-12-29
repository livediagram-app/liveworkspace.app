'use client';

// The pictures of livesites's own triggers (docs/specs/013-workspace/automations.md "The screen"; the platform's
// item-ui.md "Pictures"): the moment each one hears, resting just before and playing on hover or focus of its tile,
// its bolt lighting as it fires. Drawn from the platform's scene parts at their fixed sizes and moved by its
// automation-scenes.css alone (transform and opacity, no timers), so they sit beside the shared kinds' pictures as one
// family, and stand still on the played moment with no hover, reduced motion or Reduce motion. Loaded with the
// screen. Decoration only.

import type { ReactNode } from 'react';
import type { ItemVignette } from '@liveworkspace/automations-ui/item';
import { Fire } from '@liveworkspace/automations-ui/item';
import { Cursor, SparklesGlyph } from '@liveworkspace/automations-ui/scene-parts';
import { PANEL, at } from '@liveworkspace/ui/tile-picker/tile-scene';

// A text line, as the shared scenes draw one (scene-bits.tsx INK and INK_SOFT).
const LINE = 'h-[3px] rounded-full';
const INK = `${LINE} bg-slate-300 dark:bg-slate-600`;
const INK_SOFT = `${LINE} bg-slate-200 dark:bg-slate-700`;

/** A frame of a wireframe page: its name above it, the way the canvas labels one, and what stands in it. */
function ArtFrame({ children }: { children?: ReactNode }) {
  return (
    <div className="relative shrink-0 pt-[7px]">
      <span className={`absolute left-0 top-0 w-5 ${INK}`} />
      <div className={`relative h-[40px] w-[66px] ${PANEL}`}>
        <span className="absolute left-[6px] top-[6px] h-[7px] w-[22px] rounded-[2px] bg-slate-200 dark:bg-slate-600" />
        <span className={`absolute left-[6px] top-[17px] w-[40px] ${INK_SOFT}`} />
        {children}
      </div>
    </div>
  );
}

export const DESIGN_TRIGGER_SCENES: Readonly<Record<string, ItemVignette>> = {
  // An agent's pointer drags a block into a frame, a sparkle where it lands.
  agent_changed: ({ tone }) => (
    <div className="relative shrink-0">
      <ArtFrame>
        <span
          className={`ats-t ats-drag absolute bottom-[6px] right-[6px] h-[10px] w-[24px] rounded-[2px] ${tone.soft}`}
          style={at('none', 'translate(18px, 12px)', 120)}
        />
        <span
          className={`ats-t ats-in ats-pop absolute right-[3px] top-[3px] ${tone.label}`}
          style={at('none', 'scale(0.3) rotate(-30deg)', 520)}
        >
          <SparklesGlyph aria-hidden />
        </span>
      </ArtFrame>
      <span
        className="ats-t ats-drag absolute left-[48px] top-[36px]"
        style={at('none', 'translate(18px, 12px)', 120)}
      >
        <Cursor name="Agent" />
      </span>
      <Fire tone={tone} d={620} />
    </div>
  ),
};
