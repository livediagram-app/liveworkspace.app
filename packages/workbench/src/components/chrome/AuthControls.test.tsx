// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { avatarColour } from '@liveworkspace/account-menu/initials';
import { EXPLORER_ITEM_LABEL, explorerHrefHere } from '@liveworkspace/account-menu/explorer-item';
import { announceProfileSaved } from '@liveworkspace/settings-ui/profile-events';
import { configureWorkbench, resetWorkbenchForTests, WORKBENCH_DEFAULTS } from '../../bindings';
import {
  DEFERRED_AUTH_DEFAULT,
  DeferredAuthContext,
  type DeferredAuthState,
} from '../providers/deferred-auth';
import {
  ACCOUNT_LOADING_LABEL,
  ACCOUNT_NAME_RESERVE,
  ACCOUNT_NAME_SLOT,
  AuthControls,
  PILL_NAME_MAX,
  SignInIcon,
} from './AuthControls';
import { HEADER_ICON_SLOT_PX } from './header-action';

// The header's account control, one copy for every editor (docs/specs/007-editor/editor-app.md "Header actions"):
// each editor's door test renders it inside its own header; these hold every branch.

type DeferredAuthUser = NonNullable<DeferredAuthState['user']>;

const PICTURE = 'https://lh3.googleusercontent.com/a/own-picture';

afterEach(() => resetWorkbenchForTests());

function renderControls(
  auth: Partial<DeferredAuthState>,
  props: Parameters<typeof AuthControls>[0] = {},
) {
  const state: DeferredAuthState = { ...DEFERRED_AUTH_DEFAULT, authLoaded: true, ...auth };
  return render(
    <DeferredAuthContext.Provider value={state}>
      <AuthControls {...props} />
    </DeferredAuthContext.Provider>,
  );
}

const signedIn = (user: Partial<DeferredAuthUser>, extra: Partial<DeferredAuthState> = {}) => ({
  isSignedIn: true,
  userId: 'user_1',
  user: user as DeferredAuthUser,
  ...extra,
});

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));

describe('AuthControls', () => {
  it('holds its place with a skeleton until auth has settled: one busy status, never an empty button', () => {
    renderControls({ authLoaded: false });
    const status = screen.getByRole('status', { name: ACCOUNT_LOADING_LABEL });
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(status.hasAttribute('data-account-skeleton')).toBe(true);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    // The disc in the glyph's slot and a bar in the name's, pulsing only where motion is allowed.
    const shapes = Array.from(status.querySelectorAll<HTMLElement>('[class*="animate-pulse"]'));
    expect(shapes).toHaveLength(2);
    for (const shape of shapes) expect(shape.className).not.toMatch(/(^| )animate-pulse/);
    expect(shapes[0]!.className).toContain('size-5');
  });

  it('hugs its name once loaded, with no room kept beside it (Work Tracker 1990)', () => {
    const loading = renderControls({ authLoaded: false }).container;
    const out = renderControls({ isSignedIn: false }).container;
    const long = renderControls(signedIn({ firstName: 'Bartholomew' })).container;
    const nameless = renderControls(signedIn({})).container;
    for (const root of [loading, out, long, nameless]) {
      // No unseen sizer keeping a wider box: the control is all there is, so Share stands at the card's own gap.
      expect(root.querySelector('[data-account-reserve], [data-account-sizer]')).toBeNull();
      expect(root.querySelectorAll('[data-account-control]')).toHaveLength(1);
    }
    expect(ACCOUNT_NAME_RESERVE).toMatch(/(^| )w-12( |$)/);
    // The name is as wide as it is, up to that room, so it sits against its glyph; a longer one is cut.
    const nameOf = (root: HTMLElement) =>
      root.querySelector<HTMLElement>(':is(a, button)[data-account-control] > :nth-child(2)')!;
    for (const root of [out, long, nameless]) {
      expect(nameOf(root).className.split(' ')).toEqual(
        expect.arrayContaining(ACCOUNT_NAME_SLOT.split(' ')),
      );
    }
    expect(ACCOUNT_NAME_SLOT).toMatch(/(^| )max-w-12( |$)/);
    expect(ACCOUNT_NAME_SLOT).toContain('truncate');
    expect(ACCOUNT_NAME_SLOT).not.toMatch(/(^| )w-/);
    expect(nameOf(out).textContent).toBe('Sign In');
    expect(nameOf(long).textContent).toBe('Bartholomew');
    expect(nameOf(nameless).textContent).toBe('Account');
    // The skeleton's bar fills the whole room, on a line of the name's type, so it stands as tall as the name.
    const bar = loading.querySelector<HTMLElement>('[data-account-skeleton] > :nth-child(2)')!;
    expect(bar.className).toContain('w-12');
    expect(bar.textContent).toBe('\u00a0');
  });

  it('is named Sign In even where the card hides its words', () => {
    renderControls({ isSignedIn: false });
    expect(screen.getByRole('link').getAttribute('aria-label')).toBe('Sign In');
  });

  it('offers Sign In when signed out, returning to this page', () => {
    window.history.replaceState(null, '', '/document/d1');
    renderControls({ isSignedIn: false });
    const link = screen.getByRole('link', { name: /Sign In/ });
    expect(link.getAttribute('href')).toBe('/sign-in?redirect_url=%2Fdocument%2Fd1');
    expect(link.querySelector('svg')).not.toBeNull();
  });

  // Work Tracker 2199: a guest's account menu, beside Sign In.
  it('opens the guest menu beside Sign In: Sign In, Create Account, then the signed-in menu’s Explorer', async () => {
    window.history.replaceState(null, '', '/document/d1');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const person = renderControls(signedIn({ firstName: 'Webber' }));
    openMenu();
    const signedInItem = (await screen.findByRole('menuitem', { name: EXPLORER_ITEM_LABEL }))
      .outerHTML;
    person.unmount();

    renderControls({ isSignedIn: false });
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    openMenu();
    const items = await screen.findAllByRole('menuitem');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(items.map((i) => i.textContent)).toEqual([
      'Sign In',
      'Create Account',
      EXPLORER_ITEM_LABEL,
    ]);
    expect(items[0]!.getAttribute('href')).toBe('/sign-in?redirect_url=%2Fdocument%2Fd1');
    expect(items[1]!.getAttribute('href')).toBe('/get-started?redirect_url=%2Fdocument%2Fd1');
    expect(items[2]!.outerHTML).toBe(signedInItem);
    // Opening it asks nothing, so it makes no guest.
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('closes the guest menu as an item goes, on Escape back to its button, and on a click outside', async () => {
    renderControls({ isSignedIn: false });
    for (const name of ['Sign In', 'Create Account', EXPLORER_ITEM_LABEL]) {
      openMenu();
      const item = await screen.findByRole('menuitem', { name });
      item.addEventListener('click', (e) => e.preventDefault());
      fireEvent.click(item);
      expect(screen.queryByRole('menu')).toBeNull();
    }
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(await screen.findByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    openMenu();
    await screen.findByRole('menu');
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('shows the first name on the pill, the full name and email in the menu', () => {
    renderControls(
      signedIn({ firstName: 'Webber', fullName: 'Webber Takken', email: 'w@example.com' }),
    );
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    expect(trigger.textContent).toContain('Webber');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    openMenu();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Webber Takken')).toBeTruthy();
    expect(screen.getByText('w@example.com')).toBeTruthy();
  });

  it('cuts a long first name, never inside an emoji', () => {
    const long = `${'a'.repeat(PILL_NAME_MAX - 2)}😀xyz`;
    renderControls(signedIn({ firstName: long }));
    const label = screen
      .getByRole('button', { name: 'Account menu' })
      .querySelector('span.truncate');
    expect(label?.textContent).toBe(`${'a'.repeat(PILL_NAME_MAX - 2)}…`);
  });

  it('falls back to the username, then to Account, and skips the name block without a name', () => {
    const { unmount } = renderControls(signedIn({ username: 'webber' }));
    expect(screen.getByRole('button', { name: 'Account menu' }).textContent).toContain('webber');
    unmount();
    renderControls(signedIn({}));
    const trigger = screen.getByRole('button', { name: 'Account menu' });
    expect(trigger.textContent).toContain('Account');
    openMenu();
    expect(document.querySelector('[data-menu-label]')).toBeNull();
  });

  it('leaves the email line out when it is the name shown', () => {
    renderControls(signedIn({ email: 'w@example.com' }));
    openMenu();
    expect(screen.getAllByText('w@example.com')).toHaveLength(1);
  });

  it('leads with the Explorer, the same item as every account menu, closing as it goes', () => {
    renderControls(signedIn({ firstName: 'Webber' }));
    openMenu();
    const items = screen.getAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual([EXPLORER_ITEM_LABEL, 'Account', 'Sign Out']);
    expect(items[0]!.getAttribute('href')).toBe(explorerHrefHere());
    expect(items[0]!.querySelectorAll('svg rect')).toHaveLength(4);
    fireEvent.click(items[0]!);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens Settings on Account in place when the host can', () => {
    const onOpenAccount = vi.fn();
    renderControls(signedIn({ firstName: 'Webber' }), { onOpenAccount });
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account' }));
    expect(onOpenAccount).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it("links to the Explorer's Account settings otherwise", () => {
    renderControls(signedIn({ firstName: 'Webber' }));
    openMenu();
    const item = screen.getByRole('menuitem', { name: 'Account' });
    expect(item.getAttribute('href')).toBe('/explorer?settings=account');
    fireEvent.click(item);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('signs out to the landing page, tracked through the workbench binding', () => {
    const track = vi.fn();
    configureWorkbench({ ...WORKBENCH_DEFAULTS, track });
    const signOut = vi.fn(async () => {});
    renderControls(signedIn({ firstName: 'Webber' }, { signOut }));
    openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign Out' }));
    expect(track).toHaveBeenCalledWith('Session', 'SignedOut', undefined);
    expect(signOut).toHaveBeenCalledWith({ redirectUrl: '/' });
  });

  it('shows two initials, from the first and last names, as liveworkspace.app does', () => {
    const { unmount } = renderControls(
      signedIn({ firstName: 'Ada', lastName: 'Quinn', fullName: 'Ada Quinn' }),
    );
    const disc = () =>
      screen.getByRole('button', { name: 'Account menu' }).querySelector('[aria-hidden]');
    expect(disc()?.textContent).toBe('AQ');
    unmount();
    renderControls(signedIn({ firstName: 'Webber' }));
    expect(disc()?.textContent).toBe('WE');
  });

  it("draws the session's picture in the header slot", () => {
    renderControls(signedIn({ firstName: 'Webber', picture: PICTURE }));
    const img = screen.getByRole('button', { name: 'Account menu' }).querySelector('img');
    expect(img?.getAttribute('src')).toContain('lh3.googleusercontent.com');
    expect(img?.getAttribute('width')).toBe(String(HEADER_ICON_SLOT_PX));
  });

  it("prefers the editor's own picture, even none", () => {
    const { unmount } = renderControls(signedIn({ firstName: 'Webber' }), { picture: PICTURE });
    expect(
      screen.getByRole('button', { name: 'Account menu' }).querySelector('img'),
    ).not.toBeNull();
    unmount();
    renderControls(signedIn({ firstName: 'Webber', picture: PICTURE }), { picture: null });
    expect(screen.getByRole('button', { name: 'Account menu' }).querySelector('img')).toBeNull();
  });

  it("paints the disc in the account's colour, or Automatic's from the name (Work Tracker 1031)", () => {
    const disc = () =>
      screen
        .getByRole('button', { name: 'Account menu' })
        .querySelector<HTMLElement>('[aria-hidden]');
    const { unmount } = renderControls(
      signedIn({ firstName: 'Ada', fullName: 'Ada Quinn', colour: '#8b5cf6' }),
    );
    // Violet's deep shade, never the brand blue it used to be.
    expect(disc()?.style.getPropertyValue('--avatar')).toBe('#6d28d9');
    expect(disc()?.className).toContain('bg-(--avatar)');
    expect(disc()?.className).not.toContain('bg-brand-700');
    expect(disc()?.className).toContain('text-white');
    unmount();
    renderControls(signedIn({ firstName: 'Ada', fullName: 'Ada Quinn', colour: null }));
    expect(disc()?.style.getPropertyValue('--avatar')).toBe(avatarColour('Ada Quinn').deep);
  });

  it('repaints the disc at once when Settings › Profile saves a colour on this page', () => {
    renderControls(signedIn({ firstName: 'Ada', fullName: 'Ada Quinn', colour: '#8b5cf6' }));
    const disc = () =>
      screen
        .getByRole('button', { name: 'Account menu' })
        .querySelector<HTMLElement>('[aria-hidden]');
    act(() =>
      announceProfileSaved({ patch: { color: '#ef4444' }, name: 'Ada Quinn', color: '#ef4444' }),
    );
    expect(disc()?.style.getPropertyValue('--avatar')).toBe('#b91c1c');
  });

  it('closes the menu on a click outside', () => {
    renderControls(signedIn({ firstName: 'Webber' }));
    openMenu();
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.pointerDown(document.body);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('SignInIcon', () => {
  it('draws at 13px unless told otherwise', () => {
    const { container, rerender } = render(<SignInIcon />);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('13');
    rerender(<SignInIcon size={16} />);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('16');
  });
});
