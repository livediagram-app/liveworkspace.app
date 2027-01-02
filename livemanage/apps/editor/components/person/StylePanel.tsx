'use client';

import type { PersonStyle } from '@livemanage/people';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useId } from 'react';
import { track } from '@/lib/telemetry';
import { Quiet } from './bits';
import { FormHead } from './Form';
import { styleHeroArt } from './hero-art';
import { firstName, usePersonPage } from './context';
import { StylePicker } from './StylePicker';

export function StylePanel({ onClose }: { onClose: () => void }) {
  const { person, change } = usePersonPage();
  const id = useId();
  const { style } = person.details;
  const pick = (next: Partial<PersonStyle>) => {
    track('Style', 'Changed', next.colour ? 'Colour' : 'Backdrop');
    void change('PATCH', '', { details: { style: { ...style, ...next } } });
  };
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={id}
      size="sm"
      phoneSheet="tall"
      className="sm:!w-[420px] sm:!rounded-[20px]"
    >
      <FormHead titleId={id} title="Style" art={styleHeroArt} help="style" onClose={onClose} />
      <div className="flex flex-col gap-5 overflow-y-auto p-5">
        <StylePicker style={style} onPick={pick} />
        <Quiet>
          {`Applies to the banner, cards and buttons, everywhere ${firstName(person.name)} is shown.`}
        </Quiet>
      </div>
    </Dialog>
  );
}
