// @vitest-environment jsdom
// Add Page's popover and phone drawer (docs/specs/004-interface-design/site-editor.md "Pages sidebar"; docs/specs/
// 030-site/site-ai.md "Build with AI's page"): Build with AI only where AI can be reached, off until turned on and
// then remembered; on, Add Page adds and opens the page and starts its build. On a phone the same fields are a drawer
// with Add Page full width at its foot.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

const env = vi.hoisted(() => ({
  phone: false,
  send: null as null | ((w: string, s: AbortSignal) => Promise<string>),
}));
const ctx = { site: null as ReturnType<typeof blankSite> | null, canEdit: true, commit: vi.fn() };
const start = vi.hoisted(() => vi.fn());

vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('../library/describe-client', () => ({ useDescribeSender: () => env.send }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => env.phone,
}));
vi.mock('./page-build', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./page-build')>()),
  startPageBuild: start,
}));

const { AddPagePopover } = await import('./AddPagePopover');

const actions = { add: vi.fn(() => 'p-new') };

function open() {
  const anchor = document.createElement('div');
  anchor.innerHTML =
    '<aside data-site-pages-sidebar><button data-site-add-page>Add</button></aside>';
  document.body.append(anchor);
  setSiteEditor({ addingPage: { parentId: null } });
  return render(
    <AddPagePopover
      site={ctx.site!}
      actions={actions as unknown as Parameters<typeof AddPagePopover>[0]['actions']}
    />,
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
  env.send = vi.fn(async () => '{}');
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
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
