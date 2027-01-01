'use client';

// What a guest's People tab has in place of Invite by Email (liveworkspace/docs/specs/004-index/one-explorer.md "A
// guest's People", 003-accounts/own-space.md "Guests"): what an account lets them do here, and the one ask for one.
// Nobody can be let into a guest's space, so nothing on the tab offers to. Both links come back to People.

import { useId } from 'react';
import { GUEST_LIMITS } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { ButtonContent, buttonClassName } from '@liveworkspace/ui';
import { MY_WORK_NAME } from '@liveworkspace/ui/own-space';
import { useExtras } from '../../explorer/extras';
import { CircleCheckIcon } from '../../ui/icons';
import { PAPER, PictureGround } from '../../ui/picture-ground';
import { GuestArt } from './people-art';

export function GuestInvite() {
  const { signInHref, signUpHref } = useExtras();
  const titleId = useId();
  const places = proOn() ? GUEST_LIMITS.spaceMembers : null;
  const gains = [
    'Invite people by email or with a link',
    ...(places === null ? [] : [`Up to ${places} people in your space for free`]),
    'Everything you’ve made as a guest comes with you',
  ];
  return (
    <section
      aria-labelledby={titleId}
      data-guest-invite=""
      className={`flex flex-col @[46rem]:flex-row ${PAPER}`}
    >
      <PictureGround tone="offer" className="shrink-0 @[46rem]:w-80">
        <GuestArt name={MY_WORK_NAME} />
      </PictureGround>
      <div className="min-w-0 flex-1 p-7 max-sm:p-5">
        <h2
          id={titleId}
          className="m-0 text-pretty text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50"
        >
          Work on This With Other People
        </h2>
        <p className="m-0 mt-1 max-w-[26rem] text-pretty text-sm leading-[21px] text-slate-600 dark:text-slate-300">
          That needs an account. It’s free, and you’ll be back here to add them.
        </p>
        <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
          {gains.map((gain) => (
            <li
              key={gain}
              className="flex items-center gap-2.5 text-[13px] font-medium leading-5 text-slate-800 dark:text-slate-100"
            >
              <span className="flex shrink-0 text-emerald-700 dark:text-emerald-400">
                <CircleCheckIcon />
              </span>
              {gain}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 max-sm:flex-col">
          {signUpHref ? (
            <a
              href={signUpHref}
              className={buttonClassName({
                size: 'md',
                className: 'h-10 max-sm:h-12 max-sm:w-full',
              })}
            >
              <ButtonContent>Create Account</ButtonContent>
            </a>
          ) : null}
          <a
            href={signInHref}
            className={
              signUpHref
                ? 'relative touch-target-y text-[13px] font-semibold text-slate-900 underline underline-offset-4 dark:text-slate-50'
                : buttonClassName({ size: 'md', className: 'h-10 max-sm:h-12 max-sm:w-full' })
            }
          >
            {signUpHref ? 'I already have one' : <ButtonContent>Sign In</ButtonContent>}
          </a>
        </div>
      </div>
    </section>
  );
}
