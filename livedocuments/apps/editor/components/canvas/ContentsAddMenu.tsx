'use client';

// Add Slide's menu (docs/specs/007-editor/pages-mode.md "Contents" "Adding", "A new slide's layout", Work Tracker
// 1653): in a deck, a chevron right of Contents' Add Slide opens a small menu above it, Add Slide (laid out as the rule
// says: title and content, or the layout of the slide before) and Add Blank Slide (an empty slide, its Use a Layout
// invite showing). An Editor's alone, as Add Slide is; disabled with it at the page limit.
import { useState } from 'react';
import { lucideChevronUp, lucidePanelTop, lucideSquare } from '@liveworkspace/icons/lucide';
import { lucideGlyph, Tooltip } from '@livedocuments/ui';
import {
  MenuActionRow,
  PortalMenu,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';

const ChevronIcon = lucideGlyph(lucideChevronUp, 16);
const LaidOutIcon = lucideGlyph(lucidePanelTop, 16);
const BlankIcon = lucideGlyph(lucideSquare, 16);

// Square, the height of the foot's Add Page, in its outline (ContentsOptions' cog's shape); tinted while open.
const CHEVRON =
  'flex h-[38px] w-[30px] shrink-0 items-center justify-center rounded-lg border transition focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-40';
const REST =
  'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-brand-400/60 dark:hover:bg-brand-500/20 dark:hover:text-brand-100';
const OPEN =
  'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-400/60 dark:bg-brand-500/20 dark:text-brand-100';

export const ADD_SLIDE_MENU = 'More ways to add a slide';

export function ContentsAddMenu({
  disabled,
  onAdd,
}: {
  disabled: boolean;
  // Adds a slide after the slide here: laid out, or `blank`.
  onAdd: (opts?: { blank: true }) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const shown = open && !disabled;
  const run = (blank: boolean) => {
    setOpen(false);
    if (blank) onAdd({ blank: true });
    else onAdd();
  };
  return (
    <>
      <Tooltip label={ADD_SLIDE_MENU}>
        <button
          ref={setAnchor}
          type="button"
          aria-label={ADD_SLIDE_MENU}
          aria-haspopup="menu"
          aria-expanded={shown}
          disabled={disabled}
          data-contents-add-menu=""
          onClick={() => setOpen((o) => !o)}
          className={`${CHEVRON} ${shown ? OPEN : REST}`}
        >
          <ChevronIcon />
        </button>
      </Tooltip>
      {shown ? (
        <PortalMenu
          anchor={anchor}
          placement="above"
          onClose={() => setOpen(false)}
          landmark={ADD_SLIDE_MENU}
          label={ADD_SLIDE_MENU}
        >
          <MenuActionRow
            plain
            icon={<LaidOutIcon />}
            label="Add Slide"
            onClick={() => run(false)}
          />
          <MenuActionRow
            plain
            icon={<BlankIcon />}
            label="Add Blank Slide"
            onClick={() => run(true)}
          />
        </PortalMenu>
      ) : null}
    </>
  );
}
