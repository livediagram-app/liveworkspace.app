// @vitest-environment jsdom
// A selected item's controls on the frame (site-editor.md "Items in a section"): the item toolbar with its place and
// Move, Duplicate and Remove, the + handles before and after it, the outline round a part, and the grip's drag.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sectionRoot, type Site } from '@livesites/design/site';
import { addSectionItem, blankSite, buildSection, groupItems } from '@livesites/templates/site';

const ctx = { site: null as Site | null, canEdit: true, commit: vi.fn() };
const actions = {
  select: vi.fn(),
  add: vi.fn(),
  duplicate: vi.fn(),
  remove: vi.fn(),
  move: vi.fn(),
};
vi.mock('../useSite', () => ({ useSite: () => ctx }));
vi.mock('./useItemActions', async (orig) => ({
  ...(await orig<typeof import('./useItemActions')>()),
  useItemActions: () => actions,
}));

const { ItemControls } = await import('./ItemControls');
const { resetSiteEditorForTests, setSiteEditor } = await import('../site-editor-store');

const PAGE = 'p1';
let site: Site;
let sectionId: string;
let ids: string[];

/** One quote in a layout with room for more: Big Quote's single quote under Spotlight's limits, so its toolbar shows. */
const LONE = 'lone';

function build(variant: string, more = 0) {
  const base = blankSite('Shop');
  const section =
    variant === LONE
      ? { ...buildSection('testimonials.single'), variant: 'testimonials.spotlight' }
      : buildSection(variant);
  let s: Site = {
    ...base,
    sections: [...base.sections, { ...section, pageId: base.pages[0]!.id }],
  };
  const id = s.sections.at(-1)!.id;
  for (let i = 0; i < more; i++) s = addSectionItem(s, id, {}).site;
  return s;
}

type Rect = { left: number; top: number; width: number; height: number };
const rect = (r: Rect) =>
  ({ ...r, right: r.left + r.width, bottom: r.top + r.height, x: r.left, y: r.top }) as DOMRect;

/** A frame at its page, drawing each item at `place(i)` in its shadow root. */
function drawFrame(place: (i: number) => Rect, hostWidth = 1000) {
  document.body.innerHTML = '';
  const page = document.createElement('div');
  page.setAttribute('data-site-page', PAGE);
  const host = document.createElement('div');
  host.setAttribute('data-site-frame', 'desktop');
  Object.defineProperty(host, 'offsetWidth', { value: hostWidth, configurable: true });
  host.getBoundingClientRect = () => rect({ left: 0, top: 0, width: hostWidth, height: 800 });
  page.append(host);
  document.body.append(page);
  const root = host.attachShadow({ mode: 'open' });
  const list = document.createElement('div');
  root.append(list);
  ids.forEach((id, i) => {
    const el = document.createElement('div');
    el.setAttribute('data-node', id);
    el.getBoundingClientRect = () => rect(place(i));
    list.append(el);
  });
  return { host, root, list };
}
const row = (i: number): Rect => ({ left: 100 + i * 220, top: 200, width: 200, height: 160 });
const column = (i: number): Rect => ({ left: 100, top: 200 + i * 180, width: 400, height: 160 });

function select(index: number, part = true) {
  const item = groupItems(
    sectionRoot(
      site,
      site.sections.find((s) => s.id === sectionId)!,
    ),
  )[index]!;
  const nodeId = part ? item.children![0]!.id : item.id;
  act(() => setSiteEditor({ selection: { sectionId, nodeId }, editing: null }));
}

function mount(variant = 'pricing.cards', more = 0, layout = row, hostWidth?: number) {
  site = build(variant, more);
  ctx.site = site;
  const section = site.sections.at(-1)!;
  sectionId = section.id;
  ids = groupItems(sectionRoot(site, section)).map((n) => n.id);
  drawFrame(layout, hostWidth);
  return render(<ItemControls pageId={PAGE} frame="desktop" zoom={1} />);
}

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  ctx.canEdit = true;
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('the item controls', () => {
  it('draw nothing without an item selected, a site, the right to edit, or a drawn item', () => {
    mount();
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
    select(1);
    expect(document.querySelector('[data-item-toolbar]')).not.toBeNull();
    ctx.canEdit = false;
    cleanup();
    render(<ItemControls pageId={PAGE} frame="desktop" zoom={1} />);
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
    ctx.canEdit = true;
    ctx.site = null;
    cleanup();
    render(<ItemControls pageId={PAGE} frame="desktop" zoom={1} />);
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
    // An item the frame did not draw has no box to put controls round.
    ctx.site = site;
    drawFrame(() => ({ left: 0, top: 0, width: 0, height: 0 }));
    cleanup();
    render(<ItemControls pageId={PAGE} frame="desktop" zoom={1} />);
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
    // Nor does a page with no frame.
    document.body.innerHTML = '';
    cleanup();
    render(<ItemControls pageId={PAGE} frame="desktop" zoom={1} />);
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
  });

  it('draw nothing for a list that holds exactly one: no bar of greyed buttons', () => {
    mount('testimonials.single', 0, column);
    select(0);
    expect(document.querySelector('[data-item-toolbar]')).toBeNull();
  });

  it('name the item and its place, outline a part, and move left and right along a row', () => {
    mount();
    select(1);
    expect(screen.getByRole('toolbar', { name: 'Plan' })).toBeTruthy();
    expect(document.querySelector('[data-item-name]')!.textContent).toBe('Plan 2 of 3');
    expect(document.querySelector('[data-item-outline]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Move Earlier' }));
    expect(actions.move).toHaveBeenCalledWith(sectionId, ids[1], 0);
    fireEvent.click(screen.getByRole('button', { name: 'Move Later' }));
    expect(actions.move).toHaveBeenCalledWith(sectionId, ids[1], 2);
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(actions.duplicate).toHaveBeenCalledWith(sectionId, ids[1], 'items');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(actions.remove).toHaveBeenCalledWith(sectionId, ids[1], 'items');
    fireEvent.click(document.querySelector('[data-item-name]')!);
    expect(actions.select).toHaveBeenCalledWith(sectionId, ids[1]);
  });

  it('add an item before and after with the + handles', () => {
    mount();
    select(1);
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan Before' }));
    expect(actions.add).toHaveBeenCalledWith(sectionId, 'items', 1, undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Add Plan After' }));
    expect(actions.add).toHaveBeenCalledWith(sectionId, 'items', 2, undefined);
  });

  it('draw no outline when the whole item is selected, and stop at the first and last places', () => {
    mount();
    select(0, false);
    expect(document.querySelector('[data-item-outline]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Move Earlier' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(document.querySelector('[data-item-name]')!.getAttribute('aria-pressed')).toBe('true');
    select(2);
    expect(screen.getByRole('button', { name: 'Move Later' }).hasAttribute('disabled')).toBe(true);
  });

  it('turn Duplicate and the + handles off at the layout’s most, and Remove off at its fewest', () => {
    mount('pricing.cards', 1);
    select(0);
    expect(screen.getByRole('button', { name: 'Duplicate' }).hasAttribute('disabled')).toBe(true);
    expect(document.querySelector('[data-item-add]')).toBeNull();
    cleanup();
    const one = mount(LONE);
    select(0);
    expect(screen.getByRole('button', { name: 'Remove' }).hasAttribute('disabled')).toBe(true);
    one.unmount();
  });

  it('run up and down a column, and read a lone item’s flow from its parent', () => {
    mount('pricing.table', 0, column);
    select(1);
    expect(screen.getByRole('button', { name: 'Move Earlier' })).toBeTruthy();
    cleanup();
    const lone = mount(LONE, 0, row);
    const parent = document
      .querySelector('[data-site-frame]')!
      .shadowRoot!.querySelector('[data-node]')!.parentElement!;
    parent.style.display = 'grid';
    lone.unmount();
    mount(LONE, 0, row);
    select(0);
    expect(document.querySelector('[data-item-toolbar]')).not.toBeNull();
  });

  it('measure again when the window resizes, and put the toolbar clear of the frame’s edge', () => {
    mount('pricing.cards', 0, (i) => ({ left: 5 + i * 220, top: 4, width: 200, height: 160 }), 600);
    select(0);
    const bar = document.querySelector<HTMLElement>('[data-item-toolbar]')!;
    expect(bar.style.left).toBe('5px');
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(document.querySelector('[data-item-toolbar]')).not.toBeNull();
  });
});

describe('dragging the grip', () => {
  /** A pointer event with its position (jsdom's PointerEvent may drop it). */
  const pointer = (type: string, x: number, y: number, init: PointerEventInit = {}) => {
    const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, ...init });
    Object.defineProperty(e, 'pointerId', { value: 1 });
    return e;
  };
  const grip = () => {
    const g = document.querySelector<HTMLButtonElement>('[data-item-grip]')!;
    g.setPointerCapture = vi.fn();
    g.hasPointerCapture = () => true;
    g.releasePointerCapture = vi.fn();
    return g;
  };

  it('moves the item to the slot it is dropped in, showing a caret on the way', () => {
    mount();
    select(0);
    const g = grip();
    act(() => {
      g.dispatchEvent(pointer('pointerdown', 150, 250));
    });
    // Under the slop, nothing moves yet.
    act(() => {
      g.dispatchEvent(pointer('pointermove', 151, 250));
    });
    expect(document.querySelector('[data-item-caret]')).toBeNull();
    // Over the right half of the last item.
    act(() => {
      g.dispatchEvent(pointer('pointermove', 700, 250));
    });
    expect(document.querySelector('[data-item-caret]')).not.toBeNull();
    expect(document.querySelector('[data-item-add]')).toBeNull();
    act(() => {
      g.dispatchEvent(pointer('pointerup', 700, 250));
    });
    expect(actions.move).toHaveBeenCalledWith(sectionId, ids[0], 2);
    expect(document.querySelector('[data-item-caret]')).toBeNull();
  });

  it('drops nothing on Escape, on a cancel, or where the item already is, and ignores another button', () => {
    mount();
    select(0);
    const g = grip();
    act(() => {
      g.dispatchEvent(pointer('pointerdown', 150, 250, { button: 2 }));
    });
    expect(g.setPointerCapture).not.toHaveBeenCalled();
    act(() => {
      g.dispatchEvent(pointer('pointerdown', 150, 250));
      g.dispatchEvent(pointer('pointermove', 600, 250));
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    });
    expect(document.querySelector('[data-item-caret]')).toBeNull();
    act(() => {
      g.dispatchEvent(pointer('pointerup', 600, 250));
    });
    expect(actions.move).not.toHaveBeenCalled();
    act(() => {
      g.dispatchEvent(pointer('pointerdown', 150, 250));
      g.dispatchEvent(pointer('pointermove', 600, 250));
      g.dispatchEvent(pointer('pointercancel', 600, 250));
    });
    expect(actions.move).not.toHaveBeenCalled();
    act(() => {
      g.dispatchEvent(pointer('pointerdown', 150, 250));
      g.dispatchEvent(pointer('pointermove', 160, 300));
      g.dispatchEvent(pointer('pointerup', 160, 300));
    });
    expect(actions.move).not.toHaveBeenCalled();
  });

  it('offers no drag for the only item, and drops nothing when the frame is gone mid-drag', () => {
    mount(LONE);
    select(0);
    expect(document.querySelector('[data-item-grip]')!.hasAttribute('disabled')).toBe(true);
    cleanup();
    mount();
    select(0);
    const g = grip();
    act(() => {
      g.dispatchEvent(pointer('pointerdown', 150, 250));
    });
    document.querySelector('[data-site-page]')!.remove();
    act(() => {
      g.dispatchEvent(pointer('pointermove', 600, 250));
      g.dispatchEvent(pointer('pointerup', 600, 250));
    });
    expect(actions.move).not.toHaveBeenCalled();
  });
});

describe('a section’s paragraphs and buttons', () => {
  function mountGroup(group: 'paragraphs' | 'buttons', more = 0) {
    site = build('hero.split');
    const id = site.sections.at(-1)!.id;
    for (let i = 0; i < more; i++) site = addSectionItem(site, id, { group }).site;
    ctx.site = site;
    sectionId = id;
    ids = groupItems(sectionRoot(site, site.sections.at(-1)!), group).map((n) => n.id);
    drawFrame(group === 'buttons' ? row : column);
    render(<ItemControls pageId={PAGE} frame="desktop" zoom={1} />);
    act(() => setSiteEditor({ selection: { sectionId, nodeId: ids[0]! }, editing: null }));
  }

  it('give a hero’s paragraph the item toolbar and + handles, as itself', () => {
    mountGroup('paragraphs');
    expect(screen.getByRole('toolbar', { name: 'Paragraph' })).toBeTruthy();
    expect(document.querySelector('[data-item-name]')!.textContent).toBe('Paragraph 1 of 1');
    expect(document.querySelector('[data-item-outline]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add Paragraph After' }));
    expect(actions.add).toHaveBeenCalledWith(sectionId, 'paragraphs', 1, undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Add Paragraph Before' }));
    expect(actions.add).toHaveBeenCalledWith(sectionId, 'paragraphs', 0, undefined);
  });

  it('give a hero’s buttons theirs, up to three', () => {
    mountGroup('buttons');
    expect(document.querySelector('[data-item-name]')!.textContent).toBe('Button 1 of 2');
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(actions.duplicate).toHaveBeenCalledWith(sectionId, ids[0], 'buttons');
    cleanup();
    mountGroup('buttons', 1);
    expect(document.querySelector('[data-item-name]')!.textContent).toBe('Button 1 of 3');
    expect(screen.queryByRole('button', { name: 'Add Button After' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Duplicate' }).hasAttribute('disabled')).toBe(true);
  });
});
