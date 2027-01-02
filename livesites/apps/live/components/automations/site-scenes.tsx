'use client';

// The pictures of livesites's own triggers (docs/specs/013-workspace/automations.md "The screen"; the platform's
// item-ui.md "Pictures"): the moment each one hears, resting just before and playing on hover or focus of its tile,
// its bolt lighting as it fires. Drawn from the platform's scene parts at their fixed sizes and moved by its
// automation-scenes.css alone (transform and opacity, no timers), so they sit beside the shared kinds' pictures as one
// family, and stand still on the played moment with no hover, reduced motion or Reduce motion. Loaded with the
// screen. Decoration only.

import type { ReactNode } from 'react';
import type { ItemOwnAction, ItemVignette } from '@liveworkspace/automations-ui/item';
import { Fire, Page } from '@liveworkspace/automations-ui/item';
import { CheckGlyph, Cursor, SparklesGlyph } from '@liveworkspace/automations-ui/scene-parts';
import { lucideGlyph } from '@liveworkspace/ui';
import { lucideEye, lucideGlobe, lucideUndo2, lucideX } from '@liveworkspace/icons/lucide';
import { PANEL, at, type ToneClasses } from '@liveworkspace/ui/tile-picker/tile-scene';

const Globe = lucideGlyph(lucideGlobe, 17);
const Eye = lucideGlyph(lucideEye, 11);
const Back = lucideGlyph(lucideUndo2, 10);
const Cross = lucideGlyph(lucideX, 8);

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

/** The web, as the Publish button's glyph draws it, on a white tile. */
function Web({ tone, children }: { tone: ToneClasses; children?: ReactNode }) {
  return (
    <div className={`relative grid size-9 shrink-0 place-items-center ${PANEL}`}>
      <span className={tone.label}>
        <Globe aria-hidden />
      </span>
      {children}
    </div>
  );
}

/** A mark that lands on a corner: a tick or a cross. */
function Mark({
  solid,
  d,
  className,
  Glyph,
}: {
  solid: string;
  d: number;
  className: string;
  Glyph: ItemOwnAction['glyph'];
}) {
  return (
    <span
      className={`ats-t ats-in ats-pop absolute z-10 grid size-4 place-items-center rounded-full ${solid} ${className}`}
      style={at('none', 'scale(0.2)', d)}
    >
      <Glyph aria-hidden />
    </span>
  );
}

// Small enough that a trigger's picture and a step's stand side by side on a template's tile.
const PAGE = 'h-[36px] w-[38px]';
const BAR = 'h-[6px] rounded-[2px]';

export const SITE_TRIGGER_SCENES: Readonly<Record<string, ItemVignette>> = {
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
  // A page rises onto the web, a tick as it lands.
  site_published: ({ tone }) => (
    <div className="relative flex shrink-0 items-center gap-1.5">
      <div className="ats-t ats-drag" style={at('none', 'translate(-6px, 12px)', 80)}>
        <Page className={PAGE} />
      </div>
      <Web tone={tone}>
        <Mark solid={tone.solid} d={380} className="-bottom-0.5 -left-1" Glyph={CheckGlyph} />
      </Web>
      <Fire tone={tone} d={520} />
    </div>
  ),
  // A page stopped at a barrier, the web behind it untouched.
  publish_failed: ({ tone }) => (
    <div className="relative flex shrink-0 items-center gap-1.5">
      <div className="ats-t ats-drag relative" style={at('none', 'translateX(-12px)', 80)}>
        <Page className={PAGE} />
        <Mark
          solid="bg-red-600 text-white"
          d={320}
          className="-bottom-1.5 -right-1.5"
          Glyph={Cross}
        />
      </div>
      <span className="h-[40px] w-[4px] shrink-0 rounded-full bg-red-300 dark:bg-red-500/60" />
      <Web tone={tone} />
      <Fire tone={tone} d={520} />
    </div>
  ),
  // A line is written in one app, then the same line on the site.
  connected_changed: ({ tone }) => (
    <div className="relative flex shrink-0 items-center gap-1.5">
      {[120, 420].map((d, i) => (
        <Page key={d} className={PAGE} lines={2}>
          <span
            className={`ats-t ats-in ${BAR} w-4/5 origin-left ${i === 0 ? 'bg-slate-400 dark:bg-slate-500' : tone.solid}`}
            style={at('none', 'scaleX(0.1)', d)}
          />
        </Page>
      ))}
      <Fire tone={tone} d={620} />
    </div>
  ),
  // Three changes wait while the days are crossed off.
  changes_waiting: ({ tone }) => (
    <div className="relative flex shrink-0 items-center gap-2.5">
      <span className="flex flex-col gap-[5px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex items-center gap-1">
            <span className="size-[7px] rounded-full bg-amber-500" />
            <span className={`w-6 ${INK}`} />
          </span>
        ))}
      </span>
      <div className={`w-[52px] overflow-hidden ${PANEL}`}>
        <span className={`block h-[8px] w-full ${tone.solid}`} />
        <span className="grid grid-cols-4 gap-[3px] p-[5px]">
          {Array.from({ length: 8 }, (_, i) => (
            <span
              key={i}
              className="relative size-[8px] rounded-[2px] bg-slate-200 dark:bg-slate-700"
            >
              {i < 7 ? (
                <span
                  className={`ats-t ats-in absolute inset-0 rounded-[2px] ${tone.soft}`}
                  style={at('none', 'scale(0.2)', 80 + i * 60)}
                />
              ) : null}
            </span>
          ))}
        </span>
      </div>
      <Fire tone={tone} d={560} />
    </div>
  ),
  // A form's boxes fill in, then its button is pressed.
  contact_answered: ({ tone }) => (
    <div className="relative shrink-0">
      <div className={`flex h-[50px] w-[70px] flex-col gap-[4px] p-[7px] ${PANEL}`}>
        {[120, 300].map((d) => (
          <span
            key={d}
            className="relative block h-[10px] rounded-[2px] bg-slate-100 dark:bg-slate-700"
          >
            <span
              className={`ats-t ats-in absolute left-[4px] top-[3.5px] w-[30px] origin-left ${INK}`}
              style={at('none', 'scaleX(0.1)', d)}
            />
          </span>
        ))}
        <span className={`ml-auto h-[8px] w-[22px] rounded-[2px] ${tone.solid}`} />
      </div>
      <Fire tone={tone} d={520} />
    </div>
  ),
};

/** The pictures of the website's own steps, by kind: what each does, landing as it plays. */
export const SITE_ACTION_SCENES: Readonly<Record<string, ItemVignette>> = {
  // Two waiting pages go to the web together.
  publish_site: ({ tone }) => (
    <div className="relative flex shrink-0 items-center gap-1.5">
      <div className="relative h-[43px] w-[45px]">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="ats-t ats-drag absolute"
            style={{ left: i * 7, top: i * 7, ...at('none', 'translateX(-14px)', 80 + i * 90) }}
          >
            <Page className={PAGE} />
          </div>
        ))}
      </div>
      <Web tone={tone}>
        <Mark solid={tone.solid} d={420} className="-bottom-0.5 -right-0.5" Glyph={CheckGlyph} />
      </Web>
    </div>
  ),
  // A bar of words drops in across the top of a page.
  show_notice: ({ tone }) => (
    <div className={`relative h-[50px] w-[70px] shrink-0 overflow-hidden p-1.5 pt-[15px] ${PANEL}`}>
      <span
        className={`ats-t ats-in absolute inset-x-0 top-0 grid h-[11px] place-items-center ${tone.solid}`}
        style={at('none', 'translateY(-11px)', 140)}
      >
        <span className="h-[3px] w-8 rounded-full bg-white/80" />
      </span>
      <span className={`block w-full ${INK}`} />
      <span className={`mt-[6px] block w-4/5 ${INK_SOFT}`} />
      <span className={`mt-[6px] block w-3/5 ${INK_SOFT}`} />
    </div>
  ),
  // One line of a page is written over by another.
  change_part: ({ tone }) => (
    <div className="relative shrink-0">
      <Page className={PAGE} lines={2}>
        <span
          className={`ats-t ats-in ${BAR} w-4/5 origin-left ${tone.solid}`}
          style={at('none', 'scaleX(0.1)', 160)}
        />
      </Page>
      <Mark solid={tone.solid} d={420} className="-right-1.5 -top-1.5" Glyph={CheckGlyph} />
    </div>
  ),
  // The line that was there comes back.
  put_back: ({ tone }) => (
    <div className="relative shrink-0">
      <Page className={PAGE} lines={2}>
        <span
          className={`ats-t ats-in ${BAR} w-4/5 origin-right bg-slate-400 dark:bg-slate-500`}
          style={at('none', 'scaleX(0.1)', 160)}
        />
      </Page>
      <Mark solid={tone.solid} d={420} className="-bottom-1.5 -left-1.5" Glyph={Back} />
    </div>
  ),
  // One section of a page comes up between the others.
  show_section: ({ tone }) => (
    <div className={`relative flex h-[50px] w-[70px] shrink-0 flex-col gap-[4px] p-1.5 ${PANEL}`}>
      <span className={`${BAR} w-full bg-slate-200 dark:bg-slate-600`} />
      <span className="relative flex-1">
        <span
          className={`ats-t ats-in absolute inset-0 rounded-[3px] ${tone.soft}`}
          style={at('none', 'scaleY(0.15)', 140)}
        />
      </span>
      <span className={`${BAR} w-full bg-slate-200 dark:bg-slate-600`} />
      <Mark solid={tone.solid} d={360} className="-right-1.5 -top-1.5" Glyph={Eye} />
    </div>
  ),
  // A card drops onto a board's column, each answer on a line of its own.
  answer_card: ({ tone }) => (
    <div className={`relative flex h-[50px] w-[74px] shrink-0 gap-[5px] p-[6px] ${PANEL}`}>
      {[0, 1].map((i) => (
        <span key={i} className="flex-1 rounded-[3px] bg-slate-100 dark:bg-slate-700/60" />
      ))}
      <span
        className={`ats-t ats-in absolute left-[9px] top-[9px] flex w-[24px] flex-col gap-[3px] rounded-[3px] p-[4px] ${tone.soft}`}
        style={at('none', 'translateY(-14px)', 160)}
      >
        <span className={`w-full ${INK}`} />
        <span className={`w-3/4 ${INK}`} />
        <span className={`w-full ${INK}`} />
      </span>
      <Mark solid={tone.solid} d={420} className="-right-1.5 -top-1.5" Glyph={CheckGlyph} />
    </div>
  ),
};
