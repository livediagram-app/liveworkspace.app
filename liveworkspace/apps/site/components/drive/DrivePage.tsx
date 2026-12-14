'use client';

// The frame of liveworkspace's Drive pages (/drive/connect, /drive/connected, /drive/open): the site's header and
// footer around one centred card, as the join and pairing pages have it, and the parts each state is made of. Focus
// follows the heading at each state.
import { useSyncExternalStore, type ReactNode } from 'react';
import { signInHref } from '@/lib/accounts';
import { useSession } from '@/lib/session';
import { ACCOUNT_BUTTON as BUTTON } from '@liveworkspace/settings-ui';
import { Footer } from '../Footer';
import { Header } from '../Header';
import { JoinShell } from '../teams/JoinPage';

/** The Drive pages' frame: the join pages' card for a message; for a wait screen (`wait`), a card whose picture runs
 *  to its edges, which on a phone becomes the page itself, its buttons in a bar at the foot (drive.md "The wait
 *  screens"). */
export function DriveShell({ wait = false, children }: { wait?: boolean; children: ReactNode }) {
  if (!wait) return <JoinShell>{children}</JoinShell>;
  return (
    <div data-join-shell="" className="flex min-h-dvh flex-col">
      <Header />
      <main className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-xl flex-1 flex-col sm:min-h-0 sm:justify-center sm:px-6 sm:py-24">
        <div className="flex flex-1 flex-col bg-white sm:flex-none sm:rounded-3xl sm:border sm:border-slate-200 sm:p-3 sm:pb-10 sm:shadow-xl sm:shadow-slate-900/5 dark:bg-slate-900 sm:dark:border-slate-800 sm:dark:shadow-black/30">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}

const noChange = () => () => {};

/** This page's address (path and query), read in the browser; null while prerendered. */
export function useHere(): { search: string; path: string } | null {
  const search = useSyncExternalStore(
    noChange,
    () => window.location.search,
    () => null,
  );
  return search === null ? null : { search, path: `${window.location.pathname}${search}` };
}

// Each state keys its own heading, so a change mounts a fresh one, which takes focus.
const focusOnMount = (el: HTMLHeadingElement | null) => el?.focus();

export function DriveMessage({
  state,
  title,
  body,
  children,
}: {
  state: string;
  title: string;
  body: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="text-center" data-drive-page={state}>
      <h1
        key={state}
        ref={focusOnMount}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-tight text-slate-900 focus:outline-none dark:text-white"
      >
        {title}
      </h1>
      <p className="mx-auto mt-3 max-w-sm text-slate-600 dark:text-slate-400">{body}</p>
      {children ? (
        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row-reverse">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={`${BUTTON.primary} relative touch-target-y px-6 py-2.5`}>
      {children}
    </a>
  );
}

export function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={`${BUTTON.secondary} relative touch-target-y py-2.5`}>
      {children}
    </a>
  );
}

export function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`${BUTTON.primary} relative touch-target-y px-6 py-2.5`}
    >
      {children}
    </button>
  );
}

/** Who is here: `checking`, `out` (a sign-in card instead of the page) or `in`. */
export function useSignedIn(): 'checking' | 'out' | 'in' {
  const session = useSession();
  return session.state;
}

export function SignInFirst({ here, title, body }: { here: string; title: string; body: string }) {
  return (
    <DriveMessage state="sign-in" title={title} body={body}>
      <PrimaryLink href={signInHref(here)}>Sign In</PrimaryLink>
    </DriveMessage>
  );
}
