'use client';

// Set an Owner, in Page Health's Score Breakdown (docs/specs/030-knowledgebase/verification.md "In Page Health"): the
// button opens the owner picker hanging from itself, a pointer popover placed below it, or above it when there is no
// room below, that follows it as the rail scrolls and stays on screen on a phone. Nobody, then the people the Owner
// row offers, the owner ticked; a pick sets the owner and closes it. Work Tracker 1861: it used to open the Owner
// row's own list, far down the rail inside the folded Page Details.
import { useState, type ReactNode } from 'react';
import { AnchoredPopover } from '@liveworkspace/workbench/components/primitives/AnchoredPopover';
import { OptionRows } from '@liveworkspace/workbench/components/primitives/OptionRows';
import { Disc } from './PageHealthCard';
import type { KnowledgePerson } from './usePageKnowledge';

const POPOVER_WIDTH = 264;
const NOBODY = '';

/** Who owns the page, who it may be given to, and how to set it: Page Health's Set an Owner. */
export type OwnerChoice = {
  owner: string | undefined;
  options: readonly KnowledgePerson[];
  onSet: (owner: string | null) => void;
  /** A person's own colour, where Page Health's read brought it, for their disc. */
  colorOf?: ((id: string | undefined) => string | undefined) | undefined;
};

export function OwnerPickerButton({
  choice,
  className,
  children,
}: {
  choice: OwnerChoice;
  className: string;
  children: ReactNode;
}) {
  // The button the picker hangs from while open; null while closed.
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const { owner, options, onSet, colorOf } = choice;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={anchor !== null}
        data-owner-picker-toggle=""
        onClick={(event) => {
          const button = event.currentTarget;
          setAnchor((was) => (was ? null : button));
        }}
        className={className}
      >
        {children}
      </button>
      {anchor ? (
        <AnchoredPopover
          anchor={anchor}
          name="Set an Owner"
          width={POPOVER_WIDTH}
          pointer
          align="end"
          onClose={() => setAnchor(null)}
        >
          <div data-owner-picker="" className="p-1.5">
            <p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Owner
            </p>
            <OptionRows
              kind="single"
              label="Owner"
              selected={owner ?? NOBODY}
              rows={[
                {
                  id: NOBODY,
                  label: 'Nobody',
                  icon: (
                    <span className="size-6 rounded-full border border-dashed border-slate-300 dark:border-slate-600" />
                  ),
                },
                ...options.map((person) => ({
                  id: person.id,
                  label: person.name,
                  icon: <Disc name={person.name} color={colorOf?.(person.id)} />,
                })),
              ]}
              onPick={(id) => {
                setAnchor(null);
                anchor.focus({ preventScroll: true });
                onSet(id === NOBODY ? null : id);
              }}
            />
          </div>
        </AnchoredPopover>
      ) : null}
    </>
  );
}
