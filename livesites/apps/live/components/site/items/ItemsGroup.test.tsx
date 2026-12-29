// @vitest-environment jsdom
// The Design panel's Items group (site-editor.md "Items in a section"): a section's items as rows, a press selecting
// one, Alt+Arrow moving it, its More menu, Add under the rows; and the header's Links.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SITE_HEADER, type Site } from '@livesites/design/site';
import { addSectionItem, blankSite, buildSection } from '@livesites/templates/site';

const actions = {
  select: vi.fn(),
  add: vi.fn(),
  duplicate: vi.fn(),
  remove: vi.fn(),
  move: vi.fn(),
};
const pages = { go: vi.fn(), drop: vi.fn(), toggleNav: vi.fn(), full: false };
vi.mock('./useItemActions', async (orig) => ({
  ...(await orig<typeof import('./useItemActions')>()),
  useItemActions: () => actions,
}));
vi.mock('../pages/usePageActions', () => ({ usePageActions: () => pages }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

const { SectionItemsGroups } = await import('./ItemsGroup');
const { resetSiteEditorForTests, siteEditorState } = await import('../site-editor-store');

function withSection(variant: string, extra: Partial<Site['sections'][number]> = {}) {
  const site = blankSite('Shop');
  const section = { ...buildSection(variant), pageId: site.pages[0]!.id, ...extra };
  return { site: { ...site, sections: [...site.sections, section] }, section };
}

const pricing = () => withSection('pricing.cards');

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  pages.full = false;
  // The row motion and focus wait for a frame; run them at once.
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => {
    f(0);
    return 0;
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('a section’s items', () => {
  it('lists them as rows with the count and the layout’s most, and marks the selected one', () => {
    const { site, section } = pricing();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    expect(screen.getByRole('list', { name: 'Plans' })).toBeTruthy();
    expect(container.querySelector('[data-items-count]')!.textContent).toBe('3 of 4');
    const rows = container.querySelectorAll('[data-site-item-row]');
    expect(rows).toHaveLength(3);
    const id = rows[1]!.getAttribute('data-site-item-row')!;
    cleanup();
    const again = render(<SectionItemsGroups site={site} section={section} selectedId={id} />);
    expect(again.container.querySelector('[data-selected]')).not.toBeNull();
    expect(
      again.container.querySelector('[aria-current="true"]')!.getAttribute('data-site-item-row'),
    ).toBe(id);
  });

  it('lists a selected plan’s features after the plans, with the plan marked while a feature is', () => {
    const { site, section } = pricing();
    const none = render(<SectionItemsGroups site={site} section={section} selectedId={null} />);
    expect(none.queryByRole('list', { name: 'Features' })).toBeNull();
    cleanup();
    const plan = section.root.children!.flatMap(function walk(n): (typeof n)[] {
      return n.name === 'Item' ? [n] : (n.children ?? []).flatMap(walk);
    })[1]!;
    const rows = render(<SectionItemsGroups site={site} section={section} selectedId={plan.id} />);
    const features = rows.getByRole('list', { name: 'Features' });
    const ids = [...features.querySelectorAll('[data-site-item-row]')].map((r) =>
      r.getAttribute('data-site-item-row'),
    );
    expect(ids.length).toBeGreaterThan(1);
    cleanup();
    const onFeature = render(
      <SectionItemsGroups site={site} section={section} selectedId={ids[0]!} scope={plan.id} />,
    );
    const plans = onFeature.getByRole('list', { name: 'Plans' });
    expect(plans.querySelector('[aria-current="true"]')!.getAttribute('data-site-item-row')).toBe(
      plan.id,
    );
    const list = onFeature.getByRole('list', { name: 'Features' });
    expect(list.querySelector('[aria-current="true"]')!.getAttribute('data-site-item-row')).toBe(
      ids[0],
    );
    fireEvent.click(onFeature.container.querySelector('[data-items-add="points"]')!);
    expect(actions.add).toHaveBeenCalledWith(section.id, 'points', undefined, plan.id);
  });

  it('shows only the count where a layout has room for many', () => {
    const { site, section } = withSection('gallery.grid');
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    expect(container.querySelector('[data-items-count]')!.textContent).toMatch(/^\d+$/);
  });

  it('draws no group for a list that holds exactly one (Big Quote’s quote)', () => {
    const { site, section } = withSection('testimonials.single');
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('draws nothing for a section with no items', () => {
    const { site, section } = withSection('hero.split');
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('selects a row on a press, adds at the end, and refuses an add past the room', () => {
    const { site, section } = pricing();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    const row = container.querySelector('[data-site-item-row]') as HTMLElement;
    fireEvent.click(row, { timeStamp: 1 });
    expect(actions.select).toHaveBeenCalledWith(section.id, row.getAttribute('data-site-item-row'));
    fireEvent.click(container.querySelector('[data-items-add]')!);
    expect(actions.add).toHaveBeenCalledWith(section.id, 'items', undefined, undefined);
  });

  it('disables Add at the layout’s most, and a press adds nothing', () => {
    const { site, section } = pricing();
    const full = addSectionItem(site, section.id, {}).site;
    const { container } = render(
      <SectionItemsGroups
        site={full}
        section={full.sections.find((x) => x.id === section.id)!}
        selectedId={null}
      />,
    );
    const add = container.querySelector('[data-items-add]') as HTMLElement;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(add);
    expect(actions.add).not.toHaveBeenCalled();
    expect(container.querySelector('[data-items-count]')!.textContent).toBe('4 of 4');
    // Duplicate is off in a row's menu too, and says why.
    fireEvent.click(container.querySelector('[data-row-more]')!);
    const dup = screen.getByText('Duplicate').closest('[role], button') as HTMLElement;
    expect(dup.hasAttribute('disabled') || dup.getAttribute('aria-disabled') === 'true').toBe(true);
  });

  it('moves a row with Alt+Arrow, steps focus with a bare Arrow, and stops at the ends', () => {
    const { site, section } = pricing();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    const rows = [...container.querySelectorAll<HTMLElement>('[data-site-item-row]')];
    fireEvent.keyDown(rows[0]!, { key: 'ArrowDown', altKey: true });
    expect(actions.move).toHaveBeenCalledWith(section.id, rows[0]!.dataset.siteItemRow, 1);
    actions.move.mockClear();
    fireEvent.keyDown(rows[0]!, { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(rows[2]!, { key: 'ArrowDown' });
    fireEvent.keyDown(rows[1]!, { key: 'ArrowUp' });
    fireEvent.keyDown(rows[1]!, { key: 'Enter' });
    expect(actions.move).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(rows[1]!, { key: 'ArrowDown', altKey: true, isComposing: true });
  });

  it('opens a row’s More menu with Move Earlier, Move Later, Duplicate and Remove', () => {
    const { site, section } = pricing();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    const more = container.querySelectorAll<HTMLElement>('[data-row-more]');
    const id = (i: number) =>
      container.querySelectorAll('[data-site-item-row]')[i]!.getAttribute('data-site-item-row')!;
    // The first has nothing earlier, the last nothing later.
    fireEvent.click(more[0]!);
    expect(screen.queryByRole('menuitem', { name: 'Move Earlier' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move Later' }));
    expect(actions.move).toHaveBeenCalledWith(section.id, id(0), 1);
    fireEvent.click(more[1]!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move Earlier' }));
    expect(actions.move).toHaveBeenCalledWith(section.id, id(1), 0);
    fireEvent.click(more[2]!);
    expect(screen.queryByRole('menuitem', { name: 'Move Later' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
    expect(actions.duplicate).toHaveBeenCalledWith(section.id, id(2), 'items');
    fireEvent.click(more[1]!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove' }));
    expect(actions.remove).toHaveBeenCalledWith(section.id, id(1), 'items');
  });

  it('lists a contact form’s fields beside its details', () => {
    const { site, section } = withSection('contact.form');
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    expect(container.querySelector('[data-site-items="fields"]')).not.toBeNull();
    expect(container.querySelector('[data-items-add="fields"]')).not.toBeNull();
  });
});

describe('the header’s links', () => {
  function headed() {
    let site = blankSite('Shop');
    site = {
      ...site,
      pages: [
        ...site.pages,
        { id: 'p2', route: '/about', title: 'About' },
        { id: 'p3', route: '/hidden', title: '', nav: false },
        { id: 'p4', route: '/about/team', title: 'Team' },
      ],
    };
    const section = site.sections.find((s) => s.pageId === SITE_HEADER) ?? {
      ...buildSection('header.simple'),
      pageId: SITE_HEADER,
    };
    return { site, section };
  }

  it('lists the pages the navigation shows, and goes to one on a press', () => {
    const { site, section } = headed();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    const rows = container.querySelectorAll<HTMLElement>('[data-site-link-row]');
    expect(rows).toHaveLength(3);
    fireEvent.click(rows[1]!, { timeStamp: 1 });
    expect(pages.go).toHaveBeenCalledWith('p2');
  });

  it('moves a link among the pages at its own level with Alt+Arrow and its menu', () => {
    const { site, section } = headed();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    const rows = [...container.querySelectorAll<HTMLElement>('[data-site-link-row]')];
    fireEvent.keyDown(rows[1]!, { key: 'ArrowUp', altKey: true });
    expect(pages.drop).toHaveBeenCalledWith('p2', rows[0]!.dataset.siteLinkRow, 'before');
    pages.drop.mockClear();
    fireEvent.keyDown(rows[1]!, { key: 'ArrowDown' });
    // Team is inside About: About has no sibling after it.
    fireEvent.keyDown(rows[1]!, { key: 'ArrowDown', altKey: true });
    expect(pages.drop).not.toHaveBeenCalled();
    const more = container.querySelectorAll<HTMLElement>('[data-row-more]');
    fireEvent.click(more[0]!);
    expect(screen.queryByRole('menuitem', { name: 'Move Earlier' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move Later' }));
    expect(pages.drop).toHaveBeenCalledWith(rows[0]!.dataset.siteLinkRow, 'p2', 'after');
    fireEvent.click(more[1]!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move Earlier' }));
    fireEvent.click(more[1]!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Hide from Navigation' }));
    expect(pages.toggleNav).toHaveBeenCalledWith('p2');
  });

  it('adds a link by showing a hidden page, or by starting a new one', () => {
    const { site, section } = headed();
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={null} />,
    );
    fireEvent.click(container.querySelector('[data-links-add]')!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Untitled Page' }));
    expect(pages.toggleNav).toHaveBeenCalledWith('p3');
    fireEvent.click(container.querySelector('[data-links-add]')!);
    fireEvent.click(screen.getByRole('menuitem', { name: 'New Page' }));
    expect(siteEditorState().addingPage).toEqual({ parentId: null });
  });
});

describe('a section’s own paragraphs and buttons', () => {
  it('list only while one of them is selected', async () => {
    const { groupItems } = await import('@livesites/templates/site');
    const { sectionRoot } = await import('@livesites/design/site');
    const { site, section } = withSection('hero.split');
    const body = groupItems(sectionRoot(site, section), 'paragraphs')[0]!;
    const { container } = render(
      <SectionItemsGroups site={site} section={section} selectedId={body.id} />,
    );
    expect(screen.getByRole('list', { name: 'Paragraphs' })).toBeTruthy();
    expect(container.querySelector('[data-site-items="buttons"]')).toBeNull();
  });
});
