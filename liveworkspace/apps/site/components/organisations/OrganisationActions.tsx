'use client';

import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { lucideBuilding2 } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { useSession } from '@/lib/session';
import { CLOSING_PRIMARY, CLOSING_SECONDARY } from '../landing/AccountActions';
import { HERO_PRIMARY, HERO_SECONDARY } from '../landing/HeroActions';

// The Organisations page's buttons (liveworkspace/docs/specs/010-site/site.md "Organisations", The buttons). Signed
// out, both ask for an account: Create Your Free Account returns to the Explorer, Create an Organisation to this page's
// #create. Signed in, Create an Organisation opens the Explorer's New Team dialog with Add to Organisation on, and
// arriving at #create opens it at once. Until the page knows, the signed-out pair shows; both states have two buttons.

const BuildingIcon = lucideGlyph(lucideBuilding2, 16);

/** Create Your Free Account: back to the Explorer, where the welcome's Team step can make the organisation. */
export const SIGN_UP_HREF = '/sign-up?return=%2Fexplorer';
/** Create an Organisation, signed out: an account first, then back here with the dialog open. */
export const SIGN_UP_TO_CREATE_HREF = '/sign-up?return=%2Forganisations%23create';
/** The hash that opens Create an Organisation on arrival. */
export const CREATE_HASH = '#create';
export const GUIDE_HREF = '/help/collaboration/teams/organisations/';

const loadDialog = () => import('./OrganisationNewTeam');
const OrganisationNewTeam = lazy(loadDialog);

/** Create an Organisation for someone signed in: a button that opens New Team in place, its code fetched on approach. */
function CreateButton({
  className,
  opensOnArrival,
}: {
  className: string;
  opensOnArrival?: boolean;
}) {
  // Drawn only once the session is known to be signed in, so always in the browser: #create opens it at once.
  const [open, setOpen] = useState(
    () => opensOnArrival === true && window.location.hash === CREATE_HASH,
  );
  useEffect(() => {
    if (!opensOnArrival || window.location.hash !== CREATE_HASH) return;
    // Once: a reload or Back doesn't open it again.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, [opensOnArrival]);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={className}
        onPointerEnter={() => void loadDialog()}
        onFocus={() => void loadDialog()}
        onClick={() => setOpen(true)}
      >
        <BuildingIcon aria-hidden />
        Create an Organisation
      </button>
      {open ? (
        <Suspense fallback={null}>
          <OrganisationNewTeam onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

/** The hero's two buttons. */
export function OrganisationHeroActions() {
  const inside = useSession().state === 'in';
  return (
    <div
      data-organisation-actions={inside ? 'signed-in' : 'signed-out'}
      className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:justify-start"
    >
      {inside ? (
        <>
          <CreateButton className={HERO_PRIMARY} opensOnArrival />
          <a href="/explorer" className={HERO_SECONDARY}>
            Open Explorer
          </a>
        </>
      ) : (
        <>
          <a href={SIGN_UP_HREF} className={HERO_PRIMARY}>
            Create Your Free Account
          </a>
          <a href={SIGN_UP_TO_CREATE_HREF} className={HERO_SECONDARY}>
            <BuildingIcon aria-hidden />
            Create an Organisation
          </a>
        </>
      )}
    </div>
  );
}

/** The closing banner's line and buttons, under its heading. */
export function OrganisationClosingActions({ line }: { line: ReactNode }) {
  const inside = useSession().state === 'in';
  return (
    <div data-organisation-closing={inside ? 'signed-in' : 'signed-out'}>
      <p className="mx-auto mt-4 max-w-xl text-lg text-pretty text-slate-300">{line}</p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        {inside ? (
          <CreateButton className={`${CLOSING_PRIMARY} gap-2`} />
        ) : (
          <a href={SIGN_UP_HREF} className={CLOSING_PRIMARY}>
            Create Your Free Account
          </a>
        )}
        <a href={GUIDE_HREF} className={CLOSING_SECONDARY}>
          Read the Guide
        </a>
      </div>
    </div>
  );
}
