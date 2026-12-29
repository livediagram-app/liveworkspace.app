// @vitest-environment jsdom
// Start a Site (docs/specs/004-interface-design/site-editor.md "Start a Site"; docs/specs/030-site/site-ai.md): the
// shared start panel. Its × makes the Blank Site rather than leaving the fork's wireframe page; a card makes its site at
// once; a guest's Describe It is badged Sign In and opens the Sign In screen at once, and the api's refusal (the
// backstop) still shows with a Sign In link that comes back here; From a livedesign Wireframe opens its dialog, whose
// Cancel goes back to the start.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SITE_AI_WORDS } from '@livesites/api-schema';
import type { Site } from '@livesites/design/site';

const host = vi.hoisted(() => ({
  made: [] as Site[],
  closed: [] as string[],
  send: null as null | ((words: string, signal: AbortSignal) => Promise<string>),
  guest: false,
}));
vi.mock('./useSite', () => ({
  useSite: () => ({ replace: (s: Site) => host.made.push(s), tabId: 'tab-1', canEdit: true }),
}));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({
    siteName: 'Corner Shop',
    nameSite: () => {},
    designId: 'design-1',
    selfParticipant: { id: 'user-1' },
  }),
}));
vi.mock('./library/describe-client', () => ({ useDescribeSender: () => host.send }));
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ authLoaded: true, isSignedIn: !host.guest }),
}));
vi.mock('@liveworkspace/workbench/components/gate/GateDialog', () => ({
  GateDialog: ({ tool }: { tool: string }) => (
    <div role="dialog" aria-label={`Sign In for ${tool}`} />
  ),
}));
vi.mock('@/components/chrome/auth-shared', () => ({
  useAuthHrefs: () => ({ signInHref: '/sign-in?next=%2Fdesign%2Fdesign-1' }),
}));
vi.mock('@/components/start/close-start-for-blank', () => ({
  closeStartForBlank: (tabId: string) => host.closed.push(tabId),
}));
vi.mock('@/components/primitives/HelpArticleLink', () => ({ HelpArticleLink: () => null }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/lib/api/connected', () => ({
  connectedApi: { wireframe: () => new Promise(() => {}) },
}));
vi.mock('./connected/useConnectedReads', () => ({ useConnectedOwner: () => 'user-1' }));
vi.mock('./start/WireframeStart', () => ({
  WireframeStart: () => <p data-wireframe-start="" />,
}));
vi.mock('./start/template-preview', () => ({ SiteTemplatePreview: () => null }));
vi.mock('@/components/start/StartSaveSwitch', () => ({ StartSaveSwitch: () => null }));

import { StartSiteDialog } from './StartSiteDialog';
import { DescribeSignInDoor, resetDescribeSignInForTests } from './library/DescribeSignInGate';

beforeEach(() => {
  host.made = [];
  host.closed = [];
  host.send = null;
  host.guest = false;
  resetDescribeSignInForTests();
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const card = (id: string) => document.querySelector<HTMLElement>(`[data-start-card="${id}"]`);
const rail = (id: string) => document.querySelector<HTMLElement>(`[data-rail="${id}"]`)!;

describe('Start a Site', () => {
  it('is the shared start panel, opening on Recommended', () => {
    render(<StartSiteDialog />);
    expect(screen.getByRole('region', { name: 'Start a Site' })).toBeTruthy();
    expect(rail('recommended').getAttribute('aria-current')).toBe('true');
    expect(card('bakery')).toBeTruthy();
  });

  it('makes the Blank Site on its close, closing the fork start for the tab', () => {
    render(<StartSiteDialog />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(host.closed).toEqual(['tab-1']);
    expect(host.made).toHaveLength(1);
    const site = host.made[0]!;
    expect(site.settings.name).toBe('Corner Shop');
    expect(site.pages.map((p) => p.route)).toEqual(['/']);
  });

  it("makes the Blank Site from Start Fresh's card", () => {
    render(<StartSiteDialog />);
    fireEvent.click(rail('start-fresh'));
    fireEvent.click(card('start:blank')!);
    expect(host.closed).toEqual(['tab-1']);
    expect(host.made[0]!.pages.map((p) => p.route)).toEqual(['/']);
  });

  it('makes a template at once from its category', () => {
    render(<StartSiteDialog />);
    fireEvent.click(rail('events'));
    expect(card('bakery')).toBeNull();
    fireEvent.click(card('wedding')!);
    expect(host.made[0]!.settings.template).toBe('wedding');
  });

  it('finds a template by the words people use, leading with the one it names', () => {
    render(<StartSiteDialog />);
    const search = screen.getByRole('textbox', { name: /^Search \d+ templates$/ });
    fireEvent.change(search, { target: { value: 'weddings' } });
    const best = screen.getByRole('region', { name: 'Best Match' });
    expect(best.querySelector('[data-start-card]')!.getAttribute('data-start-card')).toBe(
      'wedding',
    );
    fireEvent.change(search, { target: { value: 'sourdough' } });
    const shown = [...document.querySelectorAll('[data-start-card]')].map((c) =>
      c.getAttribute('data-start-card'),
    );
    expect(shown).toEqual(['bakery']);
    fireEvent.change(search, { target: { value: 'zzqx' } });
    expect(screen.getAllByText(/No site templates/).length).toBeGreaterThan(0);
  });

  it('offers no Describe It where AI cannot be asked', () => {
    render(<StartSiteDialog />);
    fireEvent.click(rail('start-fresh'));
    expect(card('start:describe')).toBeNull();
    expect(card('start:wireframe')).toBeTruthy();
  });

  it("shows Describe It's refusal with a Sign In link that comes back here", async () => {
    host.send = () => Promise.reject(new Error(SITE_AI_WORDS.needsAccount));
    render(<StartSiteDialog />);
    fireEvent.click(rail('start-fresh'));
    fireEvent.click(card('start:describe')!);
    fireEvent.change(screen.getByLabelText('What Is the Site For?'), {
      target: { value: 'A bike repair shop in Leeds' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Make the Site/ }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Describing with AI needs an account.');
    const signIn = screen.getByRole('link', { name: 'Sign In' });
    expect(signIn.getAttribute('href')).toBe('/sign-in?next=%2Fdesign%2Fdesign-1');
    await waitFor(() => expect(host.made).toEqual([]));
  });

  it("makes the site Describe It's words write, and its Cancel goes back to the start", async () => {
    host.send = vi.fn(() => Promise.resolve('{}'));
    render(<StartSiteDialog />);
    fireEvent.click(rail('start-fresh'));
    fireEvent.click(card('start:describe')!);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('What Is the Site For?')).toBeNull();
    expect(screen.getByRole('region', { name: 'Start a Site' })).toBeTruthy();
    expect(host.made).toEqual([]);
    fireEvent.click(card('start:describe')!);
    fireEvent.change(screen.getByLabelText('What Is the Site For?'), {
      target: { value: 'A bike repair shop in Leeds' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Make the Site/ }));
    await waitFor(() => expect(host.made).toHaveLength(1));
    expect(host.send).toHaveBeenCalledWith('A bike repair shop in Leeds', expect.anything());
  });

  it("badges a guest's Describe It Sign In and opens the Sign In screen at once, never the field", async () => {
    host.guest = true;
    host.send = vi.fn(() => Promise.resolve('{}'));
    render(
      <>
        <StartSiteDialog />
        <DescribeSignInDoor />
      </>,
    );
    fireEvent.click(rail('start-fresh'));
    expect(card('start:describe')!.textContent).toContain('Sign In');
    fireEvent.click(card('start:describe')!);
    expect(await screen.findByRole('dialog', { name: 'Sign In for Describe a Site' })).toBeTruthy();
    expect(screen.queryByLabelText('What Is the Site For?')).toBeNull();
    expect(host.send).not.toHaveBeenCalled();
  });

  it('opens From a livedesign Wireframe over the start, its Make the Site off until a page is chosen', () => {
    render(<StartSiteDialog />);
    fireEvent.click(rail('start-fresh'));
    fireEvent.click(card('start:wireframe')!);
    const dialog = screen.getByRole('dialog', { name: 'From a livedesign Wireframe' });
    expect(dialog.querySelector('[data-wireframe-start]')).toBeTruthy();
    const makeIt = screen.getByRole<HTMLButtonElement>('button', { name: 'Make the Site' });
    expect(makeIt.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'From a livedesign Wireframe' })).toBeNull();
    expect(host.made).toEqual([]);
  });
});
