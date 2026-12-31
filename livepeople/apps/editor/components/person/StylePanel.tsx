'use client';

import { STYLE_BACKDROPS, STYLE_COLOURS, type PersonStyle } from '@livepeople/people';
import { DialogCloseButton } from '@liveworkspace/ui';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId } from 'react';
import { track } from '@/lib/telemetry';
import { Quiet } from './bits';
import { firstName, usePersonPage } from './context';

const word = (name: string) => name[0]!.toUpperCase() + name.slice(1);

export function StylePanel({ onClose }: { onClose: () => void }) {
  const { person, change } = usePersonPage();
  const id = useId();
  const { style } = person.details;
  const pick = (next: Partial<PersonStyle>) => {
    track('Style', 'Changed', next.colour ? 'Colour' : 'Backdrop');
    void change('PATCH', '', { details: { style: { ...style, ...next } } });
  };
  const option = (name: string, on: boolean, swatch: React.ReactNode, press: () => void) => (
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
    <Dialog open onClose={onClose} titleId={id} size="sm" className="!w-[420px] !rounded-[20px]">
      <div className="flex flex-col gap-5 p-5">
        <div className="flex items-center justify-between">
          <h2 id={id} className="text-xl font-bold tracking-tight text-ink">
            Style
          </h2>
          <DialogCloseButton onClick={onClose} />
        </div>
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
                () => pick({ colour }),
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
                () => pick({ backdrop }),
              ),
            )}
          </div>
        </div>
        <Quiet>
          {`Applies to the banner, Dashboard widgets and buttons, everywhere ${firstName(person.name)} is shown.`}
        </Quiet>
      </div>
    </Dialog>
  );
}
