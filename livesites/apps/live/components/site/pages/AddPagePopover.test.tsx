// @vitest-environment jsdom
// Add Page's popover and phone drawer (docs/specs/004-interface-design/site-editor.md "Pages sidebar"; docs/specs/
// 030-site/site-ai.md "Build with AI's page"): Build with AI only where AI can be reached, off until turned on and
// then remembered; on, Add Page adds and opens the page and starts its build. On a phone the same fields are a drawer
// with Add Page full width at its foot.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const env = vi.hoisted(() => ({
  phone: false,
  guest: false,
  send: null as null | ((w: string, s: AbortSignal) => Promise<string>),
}));
const ctx = { site: null as ReturnType<typeof blankSite> | null, canEdit: true, commit: vi.fn() };
const start = vi.hoisted(() => vi.fn());

vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('../library/describe-client', () => ({ useDescribeSender: () => env.send }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.phone,
}));
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ authLoaded: true, isSignedIn: !env.guest }),
}));
// The platform's Sign In screen, drawn by name (DescribeSignInGate).
vi.mock('@liveworkspace/workbench/components/gate/GateDialog', () => ({
  GateDialog: ({ tool, onClose }: { tool: string; onClose: () => void }) => (
    <div role="dialog" aria-label={`Sign In for ${tool}`}>
      <button type="button" onClick={onClose}>
        Not Now
      </button>
    </div>
  ),
}));
vi.mock('./page-build', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./page-build')>()),
  startPageBuild: start,
}));

const { AddPagePopover } = await import('./AddPagePopover');
const { DescribeSignInDoor, resetDescribeSignInForTests } =
  await import('../library/DescribeSignInGate');

const actions = { add: vi.fn(() => 'p-new') };

function open() {
  const anchor = document.createElement('div');
  anchor.innerHTML =
    '<aside data-site-pages-sidebar><button data-site-add-page>Add</button></aside>';
  document.body.append(anchor);
  setSiteEditor({ addingPage: { parentId: null } });
  return render(
    <>
      <AddPagePopover
        site={ctx.site!}
        actions={actions as unknown as Parameters<typeof AddPagePopover>[0]['actions']}
      />
      <DescribeSignInDoor />
    </>,
  );
}

const name = (title: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: title } });
};

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  localStorage.clear();
  ctx.site = blankSite('Shop');
  env.phone = false;
  env.guest = false;
  resetDescribeSignInForTests();
  env.send = vi.fn(async () => '{}');
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('the popover', () => {
  it('runs from Add Page to the far edge of the foot row, never past the sidebar', () => {
    const rect = (left: number, right: number) =>
      ({
        left,
        right,
        width: right - left,
        top: 0,
        bottom: 38,
        height: 38,
        x: left,
        y: 0,
      }) as DOMRect;
    const sidebar = document.createElement('aside');
    sidebar.setAttribute('data-site-pages-sidebar', '');
    sidebar.innerHTML =
      '<div data-site-pages-foot style="padding-right: 12px"><button data-site-add-page>Add</button></div>';
    document.body.append(sidebar);
    const foot = sidebar.querySelector<HTMLElement>('[data-site-pages-foot]')!;
    const add = sidebar.querySelector<HTMLElement>('[data-site-add-page]')!;
    foot.getBoundingClientRect = () => rect(0, 320);
    add.getBoundingClientRect = () => rect(12, 218);
    setSiteEditor({ addingPage: { parentId: null } });
    render(
      <AddPagePopover
        site={ctx.site!}
        actions={actions as unknown as Parameters<typeof AddPagePopover>[0]['actions']}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Add Page' }).style.width).toBe('296px');
  });
});

// site-editor.md "Pages sidebar": Add Page's fields carry their labels inside them, as the Design panel's do.
describe('Add Page’s fields', () => {
  it('holds each label inside its field, never in a row above it', () => {
    env.send = null;
    open();
    for (const name of ['Title', 'Address']) {
      const input = screen.getByRole('textbox', { name });
      const label = input.parentElement!.querySelector('[data-inside-label]')!;
      expect(label.textContent).toBe(name);
      expect(input.parentElement!.className).toContain('h-8');
    }
  });
});

describe('Build with AI', () => {
  it('is not drawn where AI cannot be reached', () => {
    env.send = null;
    open();
    expect(screen.getByRole('textbox', { name: 'Title' })).toBeTruthy();
    expect(screen.queryByRole('switch', { name: /Build with AI/ })).toBeNull();
  });

  it('is off by default, and Add Page then adds the page alone', () => {
    open();
    const sw = screen.getByRole('switch', { name: /Build with AI/ });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    name('Pricing');
    fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
    expect(actions.add).toHaveBeenCalledWith('Pricing', null, '/pricing');
    expect(start).not.toHaveBeenCalled();
    expect(siteEditorState().addingPage).toBeNull();
  });

  it('on, adds the page at once and starts its build; the choice is remembered', () => {
    open();
    fireEvent.click(screen.getByRole('switch', { name: /Build with AI/ }));
    name('Our Story');
    fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
    expect(actions.add).toHaveBeenCalledWith('Our Story', null, '/our-story');
    expect(start).toHaveBeenCalledWith('p-new', 'Our Story', {
      send: env.send,
      site: ctx.site,
      commit: ctx.commit,
    });
    cleanup();
    open();
    expect(screen.getByRole('switch', { name: /Build with AI/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });
});

describe("a guest's Build with AI", () => {
  it('opens the Sign In screen in place of Add Page; Not Now puts Add Page back, the switch off, adding without a build', async () => {
    env.guest = true;
    open();
    name('Our Story');
    fireEvent.click(screen.getByRole('switch', { name: /Build with AI/ }));
    expect(await screen.findByRole('dialog', { name: 'Sign In for Build with AI' })).toBeTruthy();
    expect(siteEditorState().addingPage).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not Now' }));
    expect(screen.queryByRole('dialog', { name: /Sign In for/ })).toBeNull();
    // The words typed so far come back with it.
    expect(siteEditorState().addingPage).toEqual({ parentId: null, title: 'Our Story' });
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' }).value).toBe(
      'Our Story',
    );
    expect(screen.getByRole('switch', { name: /Build with AI/ }).getAttribute('aria-checked')).toBe(
      'false',
    );
    name('Pricing');
    fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
    expect(actions.add).toHaveBeenCalledWith('Pricing', null, '/pricing');
    expect(start).not.toHaveBeenCalled();
  });

  it('on a phone, the Pages sheet steps aside with Add Page and both come back on Not Now', async () => {
    env.guest = true;
    env.phone = true;
    setSiteEditor({ panel: 'pages' });
    open();
    fireEvent.click(screen.getByRole('switch', { name: /Build with AI/ }));
    expect(await screen.findByRole('dialog', { name: 'Sign In for Build with AI' })).toBeTruthy();
    expect(siteEditorState().panel).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not Now' }));
    // The sheet first, Add Page over it a frame later.
    expect(siteEditorState()).toMatchObject({ panel: 'pages', addingPage: null });
    await waitFor(() =>
      expect(siteEditorState().addingPage).toEqual({ parentId: null, title: '' }),
    );
  });

  it('never builds from a choice remembered while signed in', () => {
    localStorage.setItem('livesites:build-with-ai', 'on');
    env.guest = true;
    open();
    expect(screen.getByRole('switch', { name: /Build with AI/ }).getAttribute('aria-checked')).toBe(
      'false',
    );
    name('Pricing');
    fireEvent.click(screen.getByRole('button', { name: 'Add Page' }));
    expect(start).not.toHaveBeenCalled();
  });
});

describe('on a phone', () => {
  it('is a drawer titled Add Page with the same fields and Add Page full width at its foot', () => {
    env.phone = true;
    open();
    const drawer = document.querySelector('[data-add-page-drawer]') as HTMLElement;
    expect(drawer).not.toBeNull();
    expect(drawer.getAttribute('role')).toBe('dialog');
    expect(screen.getByRole('heading', { name: 'Add Page' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Address' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: /Build with AI/ })).toBeTruthy();
    const add = screen.getByRole('button', { name: 'Add Page' });
    expect(add.className).toContain('w-full');
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
});
