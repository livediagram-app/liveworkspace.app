'use client';

// The header's account control, one copy for every editor (docs/specs/007-editor/editor-app.md "Header actions";
// `live-app.md` in livedesign):
//
//   - signed out → a "Sign in" action that returns here after sign-in, and beside it a chevron opening the guest's
//     account menu: Sign In, Create Account and the same Explorer (GuestControls, Work Tracker 2199)
//   - signed in  → the account's picture (over its two initials, as liveworkspace.app's) and first name, opening a menu with
//     Explorer (every account menu's first item, from @liveworkspace/account-menu), Account and Sign Out
//
// It reads the deferred auth context the AuthProvider supplies, so it works anywhere under the provider. While the
// session is still loading (first paint, before the token request answers) it is a skeleton of the control's own size
// (AccountSkeleton), never "Sign in" swapped for the account a tick later, and never nothing: the control arriving from
// nothing pushed Share and the rest of the corner card 103px left (Work Tracker 1957). Loaded, it is as wide as its
// name (ACCOUNT_NAME_SLOT, up to the skeleton's room), with no spare room beside it, so it stands at the card's own
// gap from Share (Work Tracker 1990; liveworkspace/docs/specs/010-site/site.md "The account control while it loads").
//
// Each editor passes only what is its own: where Account goes (`onOpenAccount`) and, for livedocuments and livedesign,
// the picture from their own-picture store (`picture`). Sign Out is tracked through the workbench's `track` binding.

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ExplorerIcon,
  EXPLORER_ITEM_LABEL,
  explorerHrefHere,
} from '@liveworkspace/account-menu/explorer-item';
import { lucideChevronDown, lucideUser } from '@liveworkspace/icons/lucide';
import {
  Glyph,
  PictureDisc,
  lucideGlyph,
  useClickOutside,
  useMenu,
  useMenuButton,
} from '@liveworkspace/ui';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { onProfileSaved } from '@liveworkspace/settings-ui/profile-events';
import { workbench } from '../../bindings';
import { accountAvatarFill, accountInitials, type SavedLook } from '../../lib/account-avatar';
import { useDeferredAuth } from '../providers/deferred-auth';
import { useAuthHrefs } from './auth-routes';
import {
  HEADER_ACTION_BOX,
  HEADER_ACTION_BTN,
  HEADER_ACTION_TONE,
  HEADER_ICON_SLOT_PX,
  HeaderGlyph,
} from './header-action';

/** The pill's first name, cut so a very long one doesn't push the label off the action. */
export const PILL_NAME_MAX = 16;

/** The most room a name takes: 3rem. The skeleton's bar fills it. */
export const ACCOUNT_NAME_RESERVE = 'block w-12 shrink-0';

/** The name itself: "Sign In", a first name or "Account", as wide as it is up to the room kept, cut with an ellipsis
 *  past it, so it sits right against its glyph with no gap inside the control. */
export const ACCOUNT_NAME_SLOT = 'block max-w-12 shrink-0 truncate';

/** What a screen reader hears while the account loads: one busy status, not an empty button. */
export const ACCOUNT_LOADING_LABEL = 'Loading account';

// The skeleton's shapes: the house skeleton's fill (SkeletonRows), pulsing only where motion is allowed.
const SKELETON_FILL = 'bg-slate-200/80 motion-safe:animate-pulse dark:bg-slate-700/60';

export type AuthControlsProps = {
  // Opens this page's Settings dialog on its Account category, in place. Without one, the item falls back to the
  // Explorer's `?settings=account` deep link.
  onOpenAccount?: () => void;
  // The picture your own chrome shows you, whatever Show My Google Picture says (an editor with an own-picture store
  // passes it). Left out, the session's `user.picture`.
  picture?: string | null;
};

// Each item leads with its glyph, as the Explorer's account menu and every other menu in the editor do.
const MENU_ITEM =
  'flex w-full cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700';
const MENU_ICON = 'shrink-0 text-slate-400';
const AccountIcon = lucideGlyph(lucideUser, 15);
const ChevronIcon = lucideGlyph(lucideChevronDown, 14);
// The menus' hairline.
const MENU_LINE = 'my-1 h-px bg-slate-100 dark:bg-slate-700';

export function AuthControls({ onOpenAccount, picture }: AuthControlsProps) {
  const { authLoaded, isSignedIn, user, signOut } = useDeferredAuth();
  // A menu button (docs/specs/004-interface-design/menus.md): the menu keyboard comes from the hooks.
  const {
    open: menuOpen,
    close: closeMenu,
    toggle,
    trigger,
    setTrigger,
    onTriggerKeyDown,
  } = useMenuButton();
  const menuRef = useRef<HTMLDivElement>(null);
  const nameId = useId();
  const savedLook = useSavedLook();

  // Click-outside closes the menu; the listener installs only while it is open.
  useClickOutside(menuRef, closeMenu, menuOpen);

  if (!authLoaded) return <AccountSkeleton />;

  if (!isSignedIn) return <GuestControls />;

  const displayName = user?.fullName ?? user?.username ?? user?.email ?? '';
  // The pill shows the first name only (or the username): the picture and first name are the recognisable "this is
  // me", and the full name is in the menu.
  const rawName = user?.firstName ?? user?.username ?? '';
  const pillLabel = !rawName
    ? null
    : rawName.length > PILL_NAME_MAX
      ? `${cutText(rawName, PILL_NAME_MAX - 1)}…`
      : rawName;

  return (
    <div className="relative flex h-full" ref={menuRef}>
      <button
        ref={setTrigger}
        data-account-control=""
        type="button"
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className={`${HEADER_ACTION_BTN} ${HEADER_ACTION_TONE}`}
      >
        <HeaderGlyph>
          {/* The Google picture when there is one, always on your own screen (liveworkspace/docs/specs/003-accounts/accounts.md
              "Profile pictures"). */}
          <PictureDisc
            pictureUrl={picture === undefined ? user?.picture : picture}
            name={displayName}
            size={HEADER_ICON_SLOT_PX}
            aria-hidden
            // The account's own colour, or for Automatic the one picked from its name, in the deep shade the white
            // initials read on in both themes (liveworkspace/docs/specs/003-accounts/accounts.md "Profiles"): the
            // same disc as liveworkspace.app's account menu, through the same custom property, and the colour of this
            // person's cursor and author dots.
            style={{ '--avatar': accountAvatarFill(user, savedLook) } as CSSProperties}
            className="bg-(--avatar) text-[10px] font-semibold text-white"
          >
            {accountInitials(user, savedLook)}
          </PictureDisc>
        </HeaderGlyph>
        <span data-account-name="" className={ACCOUNT_NAME_SLOT}>
          {pillLabel ?? 'Account'}
        </span>
      </button>
      {menuOpen ? (
        <AccountMenu trigger={trigger} onClose={closeMenu}>
          {displayName ? (
            <div
              data-menu-label=""
              id={nameId}
              aria-hidden
              className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400"
            >
              <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                {displayName}
              </p>
              {user?.email && user.email !== displayName ? (
                <p className="truncate">{user.email}</p>
              ) : null}
            </div>
          ) : null}
          {displayName ? <div role="separator" className={MENU_LINE} /> : null}
          {/* Explorer first, as in every account menu: the one Explorer on liveworkspace.app, the same label and icon
              (liveworkspace/docs/specs/010-site/site.md "The header", Work Tracker 1877). */}
          <ExplorerItem onPress={closeMenu} />
          {/* Account (docs/specs/007-editor/user-preferences.md): identity, email notifications and account deletion
              all live in the Settings dialog, so this opens it on its Account category, in place when the host can. */}
          {onOpenAccount ? (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                closeMenu();
                onOpenAccount();
              }}
              className={MENU_ITEM}
            >
              <span aria-hidden className={MENU_ICON}>
                <AccountIcon />
              </span>
              Account
            </button>
          ) : (
            <Link
              href="/explorer?settings=account"
              role="menuitem"
              tabIndex={-1}
              onClick={closeMenu}
              className={MENU_ITEM}
            >
              <span aria-hidden className={MENU_ICON}>
                <AccountIcon />
              </span>
              Account
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              closeMenu();
              workbench.track('Session', 'SignedOut', undefined);
              // Land on the marketing landing page at `/` (the router serves marketing there): once signed out, the
              // editor is the wrong default.
              void signOut({ redirectUrl: '/' });
            }}
            className={MENU_ITEM}
          >
            <span aria-hidden className={MENU_ICON}>
              <SignOutIcon size={15} />
            </span>
            Sign Out
          </button>
        </AccountMenu>
      ) : null}
    </div>
  );
}

// The Explorer, the same item in the signed-in menu and the guest's.
function ExplorerItem({ onPress }: { onPress: () => void }) {
  return (
    <a
      href={explorerHrefHere()}
      role="menuitem"
      tabIndex={-1}
      onClick={onPress}
      className={MENU_ITEM}
    >
      <span aria-hidden className={MENU_ICON}>
        <ExplorerIcon className="size-[15px]" />
      </span>
      {EXPLORER_ITEM_LABEL}
    </a>
  );
}

// Signed out: Sign In, one press away as ever, and a chevron beside it opening the guest's account menu (Sign In first
// and filled, Create Account, then the Explorer), as the sites' Guest menu orders them
// (liveworkspace/docs/specs/010-site/site.md "The header"). The pair lights as one under the pointer, the chevron a
// shade more when it is the one pointed at; the corner card draws both as its buttons (styles/corner-actions.css).
// Opening the menu asks nothing and makes no guest: every item is a plain link.
function GuestControls() {
  const { open, close, toggle, trigger, setTrigger, onTriggerKeyDown } = useMenuButton();
  const ref = useRef<HTMLDivElement>(null);
  // Return here after signing in or up.
  const { signInHref, signUpHref } = useAuthHrefs();
  useClickOutside(ref, close, open);
  return (
    <div
      ref={ref}
      data-guest-account=""
      className="relative flex h-full transition hover:bg-slate-50 dark:hover:bg-slate-800"
    >
      {/* Named by its aria-label: where the card drops its names (a phone, a compact card) the label's span hides. */}
      <Link
        href={signInHref}
        aria-label="Sign In"
        data-account-control=""
        className={`${HEADER_ACTION_BTN} ${HEADER_ACTION_TONE}`}
      >
        <HeaderGlyph>
          <SignInIcon />
        </HeaderGlyph>
        <span className={ACCOUNT_NAME_SLOT}>Sign In</span>
      </Link>
      <button
        ref={setTrigger}
        type="button"
        data-guest-menu=""
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className="-ml-1 flex h-full w-6 shrink-0 cursor-pointer items-center justify-center text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 aria-expanded:bg-slate-200 aria-expanded:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:aria-expanded:bg-slate-700 dark:aria-expanded:text-white"
      >
        <ChevronIcon aria-hidden className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <AccountMenu trigger={trigger} onClose={close}>
          <Link
            href={signInHref}
            role="menuitem"
            tabIndex={-1}
            onClick={close}
            className="m-1 flex cursor-pointer items-center justify-center gap-2 rounded bg-slate-900 px-3 py-2 text-sm font-semibold text-white outline-none transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 focus-visible:outline-solid dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 dark:focus-visible:outline-white"
          >
            <SignInIcon size={15} />
            Sign In
          </Link>
          <Link
            href={signUpHref}
            role="menuitem"
            tabIndex={-1}
            onClick={close}
            className={MENU_ITEM}
          >
            <span aria-hidden className={MENU_ICON}>
              <CreateAccountIcon />
            </span>
            Create Account
          </Link>
          <div role="separator" className={MENU_LINE} />
          <ExplorerItem onPress={close} />
        </AccountMenu>
      ) : null}
    </div>
  );
}

// The control while the session loads: the disc and a bar filling the name's room, in the action's own box, so the
// corner never starts empty. Once the session settles the control hugs its own name (Work Tracker 1990: a box kept at
// the longest name's width left a gap between Share and Sign In), so what is beside it moves by a few pixels at most.
function AccountSkeleton() {
  return (
    <span
      role="status"
      aria-busy="true"
      aria-label={ACCOUNT_LOADING_LABEL}
      data-account-control=""
      data-account-skeleton=""
      className={HEADER_ACTION_BOX}
    >
      <HeaderGlyph>
        <span className={`block size-5 rounded-full ${SKELETON_FILL}`} />
      </HeaderGlyph>
      {/* A space of the name's type keeps the line the name will have (16px in the corner card, 10px in the bar). */}
      <span className={`relative ${ACCOUNT_NAME_RESERVE}`}>
        {'\u00a0'}
        <span
          className={`absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full ${SKELETON_FILL}`}
        />
      </span>
    </span>
  );
}

// A profile saved in Settings › Profile on this page (an editor's or the Explorer's), so the disc takes a new colour
// or name at once; until then, null, and the session's colour stands (it catches up at the next token refresh).
export function useSavedLook(): SavedLook | null {
  const [saved, setSaved] = useState<SavedLook | null>(null);
  useEffect(() => onProfileSaved((p) => setSaved({ name: p.name, colour: p.color })), []);
  return saved;
}

function AccountMenu({
  trigger,
  onClose,
  children,
}: {
  trigger: HTMLElement | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const { attach, surfaceProps } = useMenu({ onClose, trigger });
  return (
    <div
      ref={attach}
      {...surfaceProps}
      className="absolute right-0 top-full mt-1 w-56 rounded-md border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10 outline-none dark:border-slate-700 dark:bg-slate-800 dark:shadow-black/30"
    >
      {children}
    </div>
  );
}

// A person with a plus beside them, the sites' Create Account glyph at this menu's size.
function CreateAccountIcon() {
  return (
    <Glyph size={15} units={24}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6" />
      <path d="M22 11h-6" />
    </Glyph>
  );
}

// Sign In's glyph turned round: the arrow leaves the door.
function SignOutIcon({ size = 13 }: { size?: number } = {}) {
  return (
    <Glyph size={size} units={16}>
      <path d="M7 3H3.5A1.5 1.5 0 0 0 2 4.5v7A1.5 1.5 0 0 0 3.5 13H7" />
      <path d="M7 8h7" />
      <path d="M11 5l3 3-3 3" />
    </Glyph>
  );
}

// Door-with-arrow glyph, the same 13px / 1.6 stroke as the other header icons, so the Sign in action reads as a peer
// of them. Exported so every sign-in affordance can wear it and read as one action.
export function SignInIcon({ size = 13 }: { size?: number } = {}) {
  return (
    <Glyph size={size} units={16}>
      <path d="M9 3h3.5A1.5 1.5 0 0 1 14 4.5v7A1.5 1.5 0 0 1 12.5 13H9" />
      <path d="M2 8h7" />
      <path d="M6 5l3 3-3 3" />
    </Glyph>
  );
}
