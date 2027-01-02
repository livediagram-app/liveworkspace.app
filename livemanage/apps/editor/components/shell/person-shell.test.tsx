// @vitest-environment jsdom
// The frame round a person's page on a phone (livemanage/docs/specs/007-editor/screens.md "On a phone").
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FULL, onPhone, onScreen, wide } from '@/test/on-screen';
import { PersonShell } from './PersonShell';

vi.mock('@liveworkspace/workbench/components/chrome/AuthControls', () => ({
  AuthControls: () => <span>Account control</span>,
}));
vi.mock('@liveworkspace/workbench/components/chrome/useEditorInbox', () => ({
  useEditorInbox: () => ({ count: 0, label: (name: string) => name }),
}));
vi.mock('@liveworkspace/workbench/hooks/persistence/useItemShareState', () => ({
  useItemShareState: () => {},
}));
vi.mock('@liveworkspace/explorer/open-item', () => ({ useOpenItem: () => null }));
vi.mock('./ItemTools', () => ({ ItemTools: () => null }));

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.scrollTo = () => {};
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const VIEWS = ['Timeline', 'Year', 'Actions', 'Journeys', 'Performance', 'Files'];
const foot = () => screen.getByRole('contentinfo', { name: 'Bottom bar' });
const views = () => screen.getByRole('navigation', { name: 'Views' });
const shell = (shown: Parameters<typeof onScreen>[1] = {}) =>
  onScreen(
    <PersonShell>
      <p>The page</p>
    </PersonShell>,
    { file: FULL, ...shown },
  );

describe('the top row on a phone', () => {
  const row = () => document.querySelector<HTMLElement>('[data-region=header]')!;

  it('has the logo, the name and its menu, then Share and the account', () => {
    onPhone();
    const page = shell();
    expect(within(row()).getByRole('button', { name: 'Apps' })).toBeTruthy();
    expect(within(row()).getByText('Priya Nair')).toBeTruthy();
    expect(within(row()).getByRole('button', { name: 'More Options' })).toBeTruthy();
    expect(within(row()).getByText('Account control')).toBeTruthy();
    fireEvent.click(within(row()).getByRole('button', { name: /^Share/ }));
    expect(page.opened).toEqual([{ kind: 'share' }]);
  });

  it.each(['edit', 'participate', 'view'] as const)(
    'offers someone who may %s no Share',
    (level) => {
      onPhone();
      shell({ level });
      expect(screen.queryByRole('button', { name: /^Share/ })).toBeNull();
      expect(within(row()).getByText('Account control')).toBeTruthy();
    },
  );

  it.each([
    ['stands the wordmark by the logo while the whole name fits', 40, true],
    ['drops it before the name is cut', 60, false],
  ])('%s', (_, name, shown) => {
    onPhone();
    // 190 of room with no wordmark in it. The menu takes 44 of it, the wordmark 90 and its gap of 8.
    const hidden = () =>
      document.querySelector('[data-logotype]')?.className.includes('invisible') ?? true;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() =>
      hidden() ? 190 : 92,
    );
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(name);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.hasAttribute('data-logotype') ? 90 : 44;
    });
    shell();
    expect(hidden()).toBe(!shown);
  });
});

describe('the foot on a phone', () => {
  it('has every view by name alone, Tools and Settings beside them, and no dot dot dot', () => {
    onPhone();
    shell();
    const links = within(views()).getAllByRole('link');
    expect(links.map((a) => a.querySelector('.truncate')?.textContent)).toEqual(VIEWS);
    for (const link of links) expect(link.querySelector('svg')).toBeNull();
    expect(within(foot()).queryByRole('button', { name: 'More' })).toBeNull();
    expect(document.querySelector('[data-footer-more]')).toBeNull();
    const settings = within(foot()).getByRole('button', { name: 'Application settings' });
    expect(views().contains(settings)).toBe(false);
    expect(within(foot()).getByRole('button', { name: /^Tools/ })).toBeTruthy();
  });

  it('keeps the icons on a computer', () => {
    wide(1300);
    shell();
    for (const link of within(views()).getAllByRole('link'))
      expect(link.querySelector('svg')).not.toBeNull();
  });

  it('is the shared strip: one Tab stop, the arrows between the views, a swipe its own', () => {
    onPhone();
    const page = shell();
    const at = (name: RegExp) => within(views()).getByRole('link', { name });
    expect(at(/^Timeline/).tabIndex).toBe(0);
    expect(at(/^Year/).tabIndex).toBe(-1);
    act(() => at(/^Timeline/).focus());
    fireEvent.keyDown(at(/^Timeline/), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(at(/^Year/));
    fireEvent.click(at(/^Year/));
    expect(page.views).toEqual(['year']);
    expect(at(/^Year/).getAttribute('aria-current')).toBe('page');
    const scroller = within(views()).getByRole('toolbar').parentElement!;
    expect(scroller.className).toContain('overscroll-x-contain');
    expect(scroller.className).toContain('touch-pan-x');
  });

  it('goes back to the top of the page when the open view is pressed', () => {
    onPhone();
    const page = shell();
    const top = vi.spyOn(document.getElementById('person')!, 'scrollTo');
    fireEvent.click(within(views()).getByRole('link', { name: /^Timeline/ }));
    expect(top).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    expect(page.views).toEqual([]);
  });
});

describe('the ground behind a dialog', () => {
  it('takes the person’s colour while their page is open, and goes with it', () => {
    onPhone();
    shell({
      file: { ...FULL, details: { ...FULL.details!, style: { colour: 'navy', backdrop: 'grid' } } },
    });
    expect(document.body.dataset.modalGround).toBe('navy');
    cleanup();
    expect(document.body.dataset.modalGround).toBeUndefined();
  });
});
