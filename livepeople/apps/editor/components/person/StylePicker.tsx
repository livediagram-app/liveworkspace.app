'use client';

// A person's colour and backdrop as swatches: the Style panel, and New Person's second step.
import { STYLE_BACKDROPS, STYLE_COLOURS, type PersonStyle } from '@livepeople/people';
import type { ReactNode } from 'react';

const word = (name: string) => name[0]!.toUpperCase() + name.slice(1);

export function StylePicker({
  style,
  onPick,
}: {
  style: PersonStyle;
  onPick: (next: Partial<PersonStyle>) => void;
}) {
  const option = (name: string, on: boolean, swatch: ReactNode, press: () => void) => (
    <button
      key={name}
      type="button"
      aria-pressed={on}
      onClick={press}
      className={`flex cursor-pointer flex-col items-center gap-[7px] rounded-[14px] p-1.5 pb-2 text-[13px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-own-ink ${on ? 'bg-own-tint shadow-[inset_0_0_0_2px_var(--own-ink)]' : 'hover:bg-inner'}`}
    >
      {swatch}
      {word(name)}
    </button>
  );
  return (
    <>
      <div role="group" aria-label="Colour" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-ink">Colour</h3>
        <div className="grid grid-cols-4 gap-2">
          {STYLE_COLOURS.map((colour) =>
            option(
              colour,
              style.colour === colour,
              <span
                aria-hidden
                data-person-colour={colour}
                className="person-swatch h-10 w-full rounded-[10px]"
              />,
              () => onPick({ colour }),
            ),
          )}
        </div>
      </div>
      <div role="group" aria-label="Backdrop" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-ink">Backdrop</h3>
        <div className="grid grid-cols-4 gap-2">
          {STYLE_BACKDROPS.map((backdrop) =>
            option(
              backdrop,
              style.backdrop === backdrop,
              <span
                aria-hidden
                data-person-backdrop={backdrop}
                className="h-14 w-full rounded-[10px] border border-edge bg-page [--page-mark:var(--box)]"
              />,
              () => onPick({ backdrop }),
            ),
          )}
        </div>
      </div>
    </>
  );
}
