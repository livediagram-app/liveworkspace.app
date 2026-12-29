// @vitest-environment jsdom
// Start a Site (docs/specs/004-interface-design/site-editor.md "The chrome"; docs/specs/030-site/site-ai.md): Cancel
// makes the Blank Site rather than leaving the fork's wireframe page; a guest's Describe It opens the Sign In screen at
// once, and the api's refusal (the backstop) still shows with a Sign In link that comes back here. From a Template's list filters by category and words
// (docs/specs/030-site/site-templates.md "In Start a Site").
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
vi.mock('./start/WireframeStart', () => ({ WireframeStart: () => null }));
vi.mock('./start/template-preview', () => ({ SiteTemplatePreview: () => null }));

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

describe('Start a Site', () => {
  it('makes the Blank Site on Cancel, closing the fork start for the tab', () => {
    render(<StartSiteDialog />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(host.closed).toEqual(['tab-1']);
    expect(host.made).toHaveLength(1);
    const site = host.made[0]!;
    expect(site.settings.name).toBe('Corner Shop');
    expect(site.pages.map((p) => p.route)).toEqual(['/']);
  });

  it("shows a guest Describe It's refusal with a Sign In link that comes back here", async () => {
    host.send = () => Promise.reject(new Error(SITE_AI_WORDS.needsAccount));
    render(<StartSiteDialog />);
    fireEvent.click(screen.getByText('Describe It'));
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

  it("opens the Sign In screen at once on a guest's Describe It, never the field", async () => {
    host.guest = true;
    host.send = vi.fn(() => Promise.resolve('{}'));
    render(
      <>
        <StartSiteDialog />
        <DescribeSignInDoor />
      </>,
    );
    fireEvent.click(screen.getByText('Describe It'));
    expect(await screen.findByRole('dialog', { name: 'Sign In for Describe a Site' })).toBeTruthy();
    expect(screen.queryByLabelText('What Is the Site For?')).toBeNull();
    expect(host.send).not.toHaveBeenCalled();
  });

  it('narrows the templates by category and by words, and makes only a template in view', () => {
    render(<StartSiteDialog />);
    const cards = () =>
      [...document.querySelectorAll('[data-start-template]')].map((c) =>
        c.getAttribute('data-start-template'),
      );
    expect(
      screen.getByRole('button', { name: /^All, \d+ templates$/ }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(cards()).toContain('bakery');
    fireEvent.click(screen.getByRole('button', { name: /^Events, \d+ templates?$/ }));
    expect(cards()).toContain('wedding');
    expect(cards()).not.toContain('bakery');
    // The bakery, chosen at the start, is out of view: Make the Site waits for a template in view.
    const makeIt = screen.getByRole<HTMLButtonElement>('button', { name: /Make the Site/ });
    expect(makeIt.disabled).toBe(true);
    fireEvent.click(document.querySelector('[data-start-template="wedding"]')!);
    expect(makeIt.disabled).toBe(false);
    fireEvent.click(makeIt);
    expect(host.made[0]!.settings.template).toBe('wedding');
  });

  it('finds a template by the words people use, and says when nothing matches', () => {
    render(<StartSiteDialog />);
    const search = screen.getByRole('textbox', { name: 'Search templates' });
    fireEvent.change(search, { target: { value: 'sourdough' } });
    const shown = [...document.querySelectorAll('[data-start-template]')].map((c) =>
      c.getAttribute('data-start-template'),
    );
    expect(shown).toEqual(['bakery']);
    fireEvent.change(search, { target: { value: 'zzqx' } });
    expect(screen.getAllByText(/No templates/).length).toBeGreaterThan(0);
  });
});
