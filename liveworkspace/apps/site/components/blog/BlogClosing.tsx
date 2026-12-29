'use client';

import { usePathname } from 'next/navigation';
import { CLOSING_PRIMARY } from '@/components/landing/AccountActions';
import { useSession } from '@/lib/session';

// The blog's closing ask (liveworkspace/docs/specs/010-site/site.md "The Blog"), inside the front door's
// ClosingBanner: one free account, back to this page after. Signed in, nothing asks the person to sign up, and the
// same box opens the Explorer instead, so the swap moves nothing.
export function BlogClosingActions() {
  const session = useSession();
  const path = usePathname() ?? '/blog';
  const inside = session.state === 'in';
  return (
    <div data-closing-actions={inside ? 'signed-in' : 'signed-out'}>
      <p className="mx-auto mt-4 max-w-xl text-lg text-slate-300">
        Every app, on one free account.
      </p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        <a
          href={inside ? '/explorer' : `/sign-up?return=${encodeURIComponent(path)}`}
          className={CLOSING_PRIMARY}
        >
          {inside ? 'Open Explorer' : 'Create Your Free Account'}
        </a>
      </div>
    </div>
  );
}
