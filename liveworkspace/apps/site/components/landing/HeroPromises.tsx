'use client';

import { lucideGlyph } from '@livediagram/ui';
import { lucideCheck } from '@liveworkspace/icons/lucide';
import { useSession } from '@/lib/session';
import { SIGNED_IN_PROMISE, SIGNED_OUT_PROMISE } from './AccountActions';

const CheckIcon = lucideGlyph(lucideCheck, 14);

const ITEM = 'flex items-center gap-1.5';

function Ticked({ text }: { text: string }) {
  return (
    <>
      <span className="text-emerald-600 dark:text-emerald-400">
        <CheckIcon />
      </span>
      {text}
    </>
  );
}

// The hero's three ticked promises (liveworkspace/docs/specs/010-site/site.md "The front door"). Every app is open
// source (each product's LICENSE). The last reads "Free to start" once the page knows someone is signed in (No sign-up
// needed says nothing to them), narrower than the signed-out words, and the swap rewrapped the row it shares with the
// tour link (Work Tracker 1964, CLS 0.066). So it holds both wordings, each with its tick, in one grid cell, the one
// not meant unseen and unheard: it keeps the wider one's room in every state, its words sit against their tick (at the
// start from `sm`, centred on a phone as the row is), and, last in the row, its spare room falls at the row's end.
export function HeroPromises() {
  const inside = useSession().state === 'in';
  const shown = inside ? SIGNED_IN_PROMISE : SIGNED_OUT_PROMISE;
  return (
    <ul
      data-hero-promises={inside ? 'signed-in' : 'signed-out'}
      className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm sm:gap-x-6 text-slate-500 dark:text-slate-400"
    >
      <li className={ITEM}>
        <Ticked text="Open source" />
      </li>
      <li className={ITEM}>
        <Ticked text="No trackers or ads" />
      </li>
      <li className="grid justify-items-center sm:justify-items-start">
        {[SIGNED_OUT_PROMISE, SIGNED_IN_PROMISE].map((text) => (
          <span
            key={text}
            data-promise-wording={text === shown ? 'shown' : 'reserve'}
            aria-hidden={text === shown ? undefined : true}
            className={`col-start-1 row-start-1 whitespace-nowrap ${ITEM}${text === shown ? '' : ' invisible'}`}
          >
            <Ticked text={text} />
          </span>
        ))}
      </li>
    </ul>
  );
}
