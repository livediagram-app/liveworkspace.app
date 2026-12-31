// @vitest-environment jsdom
// The selected section's toolbar (docs/specs/004-interface-design/site-editor.md "Sections"): an Editor's buttons for a
// page's section, a header's, a connected one's, and a Participant's one Comment button.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSection, SITE_HEADER, type SiteSection } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor } from './site-editor-store';

const ctx = {
  site: null as ReturnType<typeof blankSite> | null,
  canEdit: true,
};
const actions = {
  move: vi.fn(),
  duplicate: vi.fn(),
  swap: vi.fn(),
  saveAsComponent: vi.fn(),
  remove: vi.fn(),
};
const threads = {
  canComment: true,
  hosts: new Map<string, unknown>(),
  open: vi.fn(),
  close: vi.fn(),
};
const connected = {
  href: 'https://app.example/item' as string | null,
  refresh: vi.fn(),
  change: vi.fn(),
  disconnect: vi.fn(),
};

vi.mock('./useSite', () => ({ useSite: () => ctx }));
vi.mock('./useSectionActions', () => ({ useSectionActions: () => actions }));
vi.mock('./comments/useSectionThreads', async (orig) => ({
  ...(await orig<object>()),
  useSectionThreads: () => threads,
}));
vi.mock('./connected/useConnectedActions', () => ({ useConnectedActions: () => connected }));

const { SectionToolbar } = await import('./SectionToolbar');

function setup(section: Partial<SiteSection> & { variant?: string } = {}, where = 'page') {
  const base = blankSite('Shop');
  const made = { ...buildSection('hero.centred'), ...section };
  const site = insertSection(base, base.pages[0]!.id, made);
  ctx.site = site;
  const real = site.sections.find((s) => s.id === made.id)!;
  const pageId = where === 'page' ? base.pages[0]!.id : SITE_HEADER;
  return { site, section: real, pageId };
}

function draw(id: string, pageId: string, frame: 'desktop' | 'phone' = 'desktop') {
  return render(<SectionToolbar sectionId={id} pageId={pageId} zoom={0.5} frame={frame} />);
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  ctx.canEdit = true;
  threads.canComment = true;
  threads.hosts = new Map();
  connected.href = 'https://app.example/item';
});
afterEach(cleanup);

describe('an Editor’s toolbar on a page’s section', () => {
  it('moves, duplicates, swaps, saves as a component and deletes', () => {
    const { section, pageId } = setup();
    // A second section after it, so Move Down is open and Move Up is shut on the first.
    ctx.site = insertSection(ctx.site!, pageId, buildSection('hero.centred'));
    draw(section.id, pageId);
    expect(button('Move Up').hasAttribute('disabled')).toBe(true);
    fireEvent.click(button('Move Down'));
    expect(actions.move).toHaveBeenCalledWith(section.id, 1);
    fireEvent.click(button('Duplicate'));
    fireEvent.click(button('Swap Layout'));
    fireEvent.click(button('Save as Component'));
    fireEvent.click(button('Delete'));
    expect(actions.duplicate).toHaveBeenCalledWith(section.id);
    expect(actions.swap).toHaveBeenCalledWith(section.id);
    expect(actions.saveAsComponent).toHaveBeenCalledWith(section.id);
    expect(actions.remove).toHaveBeenCalledWith(section.id);
  });

  it('names the section’s kind beside the toolbar, but not on the narrow Phone frame', () => {
    const { section, pageId } = setup();
    const { container, rerender } = draw(section.id, pageId);
    expect(container.querySelector('.bg-cyan-700')).not.toBeNull();
    rerender(<SectionToolbar sectionId={section.id} pageId={pageId} zoom={1} frame="phone" />);
    expect(container.querySelector('.bg-cyan-700')).toBeNull();
  });

  it('names the layout a section is drawn in: a sheet stored as Reminders is a List', () => {
    const { section, pageId } = setup({
      ...buildSection('cards.checklist'),
      source: {
        kind: 'cards',
        app: 'liveplanner',
        itemId: 'plan1',
        name: 'Prices',
        sheet: 's1',
        sort: 'board',
        count: 12,
        show: 'checklist',
        slots: { title: 'c1' },
      },
    });
    const { container } = draw(section.id, pageId);
    expect(container.textContent).toContain('· List');
    expect(container.textContent).not.toContain('Reminders');
  });

  it('draws nothing for a section that is gone, while words are typed, or without a site', () => {
    const { section, pageId } = setup();
    const gone = draw('nope', pageId);
    expect(gone.container.firstChild).toBeNull();
    gone.unmount();
    setSiteEditor({ editing: { sectionId: section.id, nodeId: 'n' } });
    const editing = draw(section.id, pageId);
    expect(editing.container.firstChild).toBeNull();
    editing.unmount();
    setSiteEditor({ editing: null });
    ctx.site = null;
    expect(draw(section.id, pageId).container.firstChild).toBeNull();
  });

  it('opens and closes the section’s thread from Comment, with its count on it', () => {
    const { section, pageId } = setup();
    threads.hosts = new Map([
      [section.id, { commentThread: { resolved: false, comments: [{}, {}] } }],
    ]);
    draw(section.id, pageId);
    fireEvent.click(button('Comment'));
    expect(threads.open).toHaveBeenCalledWith(section.id, { pageId, frame: 'desktop' });
    cleanup();
    setSiteEditor({ thread: { sectionId: section.id, pageId, frame: 'desktop' } });
    draw(section.id, pageId);
    fireEvent.click(button('Comment'));
    expect(threads.close).toHaveBeenCalled();
  });

  it('leaves Comment out when the role cannot comment', () => {
    const { section, pageId } = setup();
    threads.canComment = false;
    draw(section.id, pageId);
    expect(screen.queryByRole('button', { name: 'Comment' })).toBeNull();
  });
});

describe('a site’s header', () => {
  it('offers Swap Layout alone, with no moves, copy or delete', () => {
    const base = blankSite('Shop');
    const header = base.sections.find((s) => s.pageId === SITE_HEADER)!;
    ctx.site = base;
    draw(header.id, SITE_HEADER);
    fireEvent.click(button('Swap Layout'));
    expect(actions.swap).toHaveBeenCalledWith(header.id);
    for (const name of ['Move Up', 'Duplicate', 'Delete', 'Save as Component'])
      expect(screen.queryByRole('button', { name })).toBeNull();
  });
});

describe('a connected section', () => {
  const source = {
    kind: 'docs',
    app: 'liveknowledge',
    itemId: 'kb1',
    name: 'Help',
  } as const;

  it('offers its source’s own buttons in place of Swap Layout and Save as Component', () => {
    const { section, pageId } = setup({ kind: 'docs', source } as never);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    draw(section.id, pageId);
    fireEvent.click(button('Edit in liveknowledge'));
    expect(open).toHaveBeenCalledWith('https://app.example/item', '_blank', 'noopener,noreferrer');
    fireEvent.click(button('Refresh'));
    fireEvent.click(button('Change Source'));
    fireEvent.click(button('Disconnect'));
    expect(connected.refresh).toHaveBeenCalled();
    expect(connected.change).toHaveBeenCalled();
    expect(connected.disconnect).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Swap Layout' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save as Component' })).toBeNull();
  });

  it('offers Connect Content alone while it has no source', () => {
    connected.href = null;
    const { section, pageId } = setup({ kind: 'docs' } as never);
    draw(section.id, pageId);
    expect(button('Connect Content')).toBeTruthy();
    for (const name of ['Refresh', 'Disconnect', /^Edit in/])
      expect(screen.queryByRole('button', { name })).toBeNull();
  });
});

describe('a Participant’s toolbar', () => {
  it('is one labelled Comment button with the open count', () => {
    const { section, pageId } = setup();
    ctx.canEdit = false;
    threads.hosts = new Map([[section.id, { commentThread: { resolved: false, comments: [{}] } }]]);
    draw(section.id, pageId);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(button('Comment')).toBeTruthy();
    expect(screen.getByText('Comment')).toBeTruthy();
  });
});

describe('where it sits', () => {
  it('is placed from the frame’s own drawing, and left where it is when the frame is not drawn', () => {
    const { section, pageId } = setup();
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div data-site-page="${pageId}"><div data-site-frame="desktop" id="host"></div></div>`,
    );
    const host = document.getElementById('host')!;
    Object.defineProperty(host, 'offsetWidth', { value: 1000 });
    host.getBoundingClientRect = () => ({ top: 0, left: 0, width: 500, height: 800 }) as DOMRect;
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<section data-section="${section.id}"><p class="ls-text"><span data-node="n1"></span></p></section>`;
    shadow.querySelector('[data-section]')!.getBoundingClientRect = () =>
      ({ top: 200, left: 0, width: 500, height: 300 }) as DOMRect;
    shadow.querySelector('.ls-text')!.getBoundingClientRect = () =>
      ({ top: 250, left: 10, width: 100, height: 20 }) as DOMRect;
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div data-floating-panel id="panel"></div><div data-toolbar-obstacle id="hidden"></div>',
    );
    document.getElementById('panel')!.getBoundingClientRect = () =>
      ({ top: 0, left: 400, width: 100, height: 100 }) as DOMRect;
    const hidden = document.getElementById('hidden')!;
    hidden.checkVisibility = () => false;
    setSiteEditor({ selection: { sectionId: section.id, nodeId: 'n1' } });
    const { container } = draw(section.id, pageId);
    expect(
      container.querySelector<HTMLElement>('[data-section-toolbar]')!.dataset.place,
    ).toBeTruthy();
    fireEvent(window, new Event('resize'));
    host.remove();
  });
});
