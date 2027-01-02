// @vitest-environment jsdom
// One person types into words on the page while another changes it (docs/specs/004-interface-design/site-editor.md
// "Typing goes on while others change the page"). e2e/typing-together.spec.ts holds the same with two real browsers.
import { act, cleanup, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addPage,
  deleteSection,
  insertSection,
  moveSection,
  placeSection,
  setNodeProps,
  setTheme,
  updateNode,
  updateSectionTree,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite, buildSection, swapSectionLayout } from '@livesites/templates/site';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';
import { editableInJsdom, nodesOf, twoPeople } from './two-people';

vi.mock('../site-view', async (orig) => {
  const view = { fit: vi.fn(), section: vi.fn() };
  return { ...(await orig<object>()), useSiteView: () => view };
});
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const sayEditLeft = vi.hoisted(() => vi.fn());
vi.mock('@liveworkspace/workbench/lib/away-edits', async (orig) => ({
  ...(await orig<object>()),
  sayEditLeft,
}));
vi.mock('../site-fonts-settled', () => ({ useFontsSettled: () => true }));

const OVER_THEIRS = /Someone else changed these words too/;
const held = () => document.querySelector('[data-held-keys]');

function page() {
  const base = blankSite('Shop');
  const home = base.pages[0]!.id;
  const bare: Site = { ...base, sections: base.sections.filter((s) => s.pageId !== home) };
  const hero = buildSection('hero.centred');
  const features = buildSection('features.grid');
  const site = insertSection(insertSection(bare, home, hero), home, features);
  const texts = nodesOf(hero.root).filter((n) => n.type === 'text');
  const words = texts.find((n) => /^(display|h\d)$/.test(n.props.textStyle ?? ''))!;
  const beside = texts.find((n) => n !== words)!;
  return { site, home, hero, features, words, beside };
}

/** Typing, as the browser does it: into the text the cursor is in. */
function type(el: HTMLElement, text: string) {
  const node = el.firstChild as Text;
  node.data = text;
  window.getSelection()!.setBaseAndExtent(node, 2, node, text.length);
}
const picked = () => {
  const s = window.getSelection()!;
  return { in: s.anchorNode, from: s.anchorOffset, to: s.focusOffset };
};
const key = (init: KeyboardEventInit) =>
  act(() => {
    let at: Element = document.activeElement ?? document.body;
    while (at.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    at.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, composed: true, cancelable: true, ...init }),
    );
  });
const say = (el: HTMLElement, type: string) =>
  act(() => void el.dispatchEvent(new CompositionEvent(type, { bubbles: true })));
const leave = (el: HTMLElement) => act(() => el.blur());

beforeEach(() => {
  editableInJsdom();
  sayEditLeft.mockClear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  resetSiteEditorForTests();
  setSiteEditor({ placed: true });
  if (!globalThis.CSS?.escape) vi.stubGlobal('CSS', { escape: (s: string) => s });
});

function typing(text = 'Hello there', small = false) {
  const made = page();
  const p = small ? { ...made, words: made.beside, beside: made.words } : made;
  const two = twoPeople(p.site);
  const el = two.open(p.hero.id, p.words.id);
  type(el, text);
  const text0 = el.firstChild!;
  const out: Node[] = [];
  const watch = new MutationObserver((l) => out.push(...l.flatMap((m) => [...m.removedNodes])));
  watch.observe(two.frame(), { childList: true, subtree: true });
  /** The cursor, the selection and the typed words are as they were. `now`: the element they were moved to. Without
   *  one they never left the page, even for a moment: a browser would have let go of them. */
  const unbroken = (now?: HTMLElement) => {
    out.push(...watch.takeRecords().flatMap((m) => [...m.removedNodes]));
    if (!now) expect(out.some((n) => n.contains(el))).toBe(false);
    now ??= el;
    expect(two.node(p.words.id)).toBe(now);
    expect(now.isConnected).toBe(true);
    expect(two.frame().activeElement).toBe(now);
    expect(now.contentEditable).toBe('plaintext-only');
    expect(now.textContent).toBe(text);
    expect(picked()).toEqual({ in: text0, from: 2, to: text.length });
    expect(two.editing()).not.toBeNull();
  };
  unbroken();
  return { ...p, two, el, unbroken };
}

describe('someone else changes something around the words being typed', () => {
  it('draws another part of the section and leaves the typing alone', () => {
    const { two, hero, beside, unbroken } = typing();
    two.other((s) => setNodeProps(s, hero.id, beside.id, 'desktop', { text: 'Theirs beside' }));
    expect(two.node(beside.id).textContent).toBe('Theirs beside');
    unbroken();
  });

  it('draws the words’ own new look with the typed words in it', () => {
    const { two, hero, words, el, unbroken } = typing();
    two.other((s) => setNodeProps(s, hero.id, words.id, 'desktop', { align: 'end' }));
    unbroken();
    // Another text style is another element: the cursor goes with the words.
    two.other((s) => setNodeProps(s, hero.id, words.id, 'desktop', { textStyle: 'body' }));
    const now = two.node(words.id);
    expect(now).not.toBe(el);
    expect(now.tagName).toBe('P');
    unbroken(now);
    leave(now);
    expect(two.saved(words.id)).toMatchObject({ text: 'Hello there', textStyle: 'body' });
  });

  it('moves the section on the page without moving the element being typed into', () => {
    const { two, hero, features, unbroken } = typing('Hello there', true);
    const order = () =>
      [...two.frame().querySelectorAll('[data-section]')].map((e) =>
        e.getAttribute('data-section'),
      );
    two.other((s) => moveSection(s, hero.id, 1));
    expect(order().indexOf(hero.id)).toBe(order().indexOf(features.id) + 1);
    unbroken();
    two.other((s) => moveSection(s, hero.id, -1));
    expect(order().indexOf(features.id)).toBe(order().indexOf(hero.id) + 1);
    unbroken();
  });

  it('keeps typing in the page’s one h1 when another section becomes the first', () => {
    const { two, hero, words, el, unbroken } = typing();
    expect(el.tagName).toBe('H1');
    two.other((s) => moveSection(s, hero.id, 1));
    expect(two.node(words.id).tagName).toBe('H2');
    unbroken(two.node(words.id));
  });

  it('moves another part across the words, and adds and takes away parts beside them', () => {
    const { two, hero, words, beside, unbroken } = typing();
    const flip = (n: SiteNode): SiteNode =>
      n.children?.some((c) => c.id === words.id)
        ? { ...n, children: [...n.children].reverse() }
        : n.children
          ? { ...n, children: n.children.map(flip) }
          : n;
    two.other((s) => updateSectionTree(s, hero.id, flip));
    unbroken();
    two.other((s) => updateNode(s, hero.id, beside.id, () => null));
    expect(two.node(beside.id)).toBeNull();
    unbroken();
  });

  it('puts the words in another layout, with the cursor in them', () => {
    const { two, hero, words, unbroken, el } = typing();
    const wrap = (n: SiteNode): SiteNode =>
      n.id === words.id
        ? { id: 'wrap', type: 'stack', props: {}, children: [n] }
        : n.children
          ? { ...n, children: n.children.map(wrap) }
          : n;
    two.other((s) => updateSectionTree(s, hero.id, wrap));
    expect(el.closest('[data-node="wrap"]')).not.toBeNull();
    unbroken(el);
  });

  it('goes on in the section’s next layout, whose parts are all new', () => {
    const { two, hero, words } = typing();
    two.other((s) => swapSectionLayout(s, hero.id, 'hero.split'));
    expect(two.node(words.id)).toBeNull();
    const now = two.editing()!;
    expect(siteEditorState().selection).toEqual(now);
    const el = two.frame().activeElement as HTMLElement;
    expect(el.getAttribute('data-node')).toBe(now.nodeId);
    expect(el.textContent).toBe('Hello there');
    expect(picked()).toMatchObject({ from: 2, to: 11 });
    // And on through the next change, to the save.
    two.other((s) => setNodeProps(s, hero.id, now.nodeId, 'desktop', { textAlign: 'end' }));
    expect(two.frame().activeElement).toBe(el);
    leave(el);
    expect(two.saved(now.nodeId)!.text).toBe('Hello there');
    expect(screen.queryByText(OVER_THEIRS)).toBeNull();
    two.undo();
    expect(two.saved(now.nodeId)!.text).toBe(words.props.text);
    expect(two.site().sections.find((s) => s.id === hero.id)!.variant).toBe('hero.split');
  });

  it('takes a whole new look for the site', () => {
    const { two, beside, unbroken } = typing();
    const root = two.frame().querySelector('.ls-site')!;
    const was = root.getAttribute('style');
    const neighbour = two.node(beside.id);
    two.other((s) =>
      setTheme(s, {
        ...s.theme,
        palette: { ...s.theme.palette, accent: '#ff0000' },
      }),
    );
    expect(two.frame().querySelector('.ls-site')).toBe(root);
    expect(root.getAttribute('style')).not.toBe(was);
    // Nothing in the section changed, so nothing in it is drawn again.
    expect(two.node(beside.id)).toBe(neighbour);
    unbroken();
  });
});

describe('both change the same words', () => {
  it('keeps the typist’s on the page and in the save, says so, and one Undo brings theirs back', async () => {
    const { two, hero, words, beside, el, unbroken } = typing();
    two.other((s) => setNodeProps(s, hero.id, words.id, 'desktop', { text: 'Theirs' }));
    two.other((s) => setNodeProps(s, hero.id, beside.id, 'desktop', { text: 'Theirs beside' }));
    unbroken();
    expect(two.saved(words.id)!.text).toBe('Theirs');
    leave(el);
    expect(two.saved(words.id)!.text).toBe('Hello there');
    expect(await screen.findByText(OVER_THEIRS)).toBeTruthy();
    two.undo();
    expect(two.saved(words.id)!.text).toBe('Theirs');
    expect(two.node(words.id).textContent).toBe('Theirs');
    expect(two.saved(beside.id)!.text).toBe('Theirs beside');
    expect(two.steps()).toBe(false);
  });

  it('shows theirs when the typist leaves without typing, or presses Escape', () => {
    for (const end of ['leave', 'Escape']) {
      const p = page();
      const two = twoPeople(p.site);
      const el = two.open(p.hero.id, p.words.id);
      if (end === 'Escape') type(el, 'Hello there');
      two.other((s) => setNodeProps(s, p.hero.id, p.words.id, 'desktop', { text: 'Theirs' }));
      if (end === 'leave') leave(el);
      else key({ key: 'Escape' });
      expect(two.node(p.words.id).textContent).toBe('Theirs');
      expect(two.saved(p.words.id)!.text).toBe('Theirs');
      expect(two.steps()).toBe(false);
      expect(screen.queryByText(OVER_THEIRS)).toBeNull();
      cleanup();
      resetSiteEditorForTests();
      setSiteEditor({ placed: true });
    }
  });

  it('says nothing when only the typist changed them', () => {
    const { two, el, words } = typing();
    leave(el);
    expect(two.saved(words.id)!.text).toBe('Hello there');
    expect(screen.queryByText(OVER_THEIRS)).toBeNull();
    two.undo();
    expect(two.saved(words.id)!.text).toBe(words.props.text);
    expect(two.steps()).toBe(false);
  });
});

describe('the words go while they are typed', () => {
  const SHORTCUTS: KeyboardEventInit[] = [
    { key: 'Backspace' },
    { key: 'Delete' },
    { key: 'S', shiftKey: true },
    { key: 'd', ctrlKey: true },
    { key: 'ArrowDown', altKey: true },
    { key: 'Enter' },
  ];
  for (const what of ['section', 'words'] as const)
    it(`ends typing when the ${what} are deleted, and the next keys run nothing`, () => {
      const { two, hero, features, words } = typing();
      two.other((s) =>
        what === 'section'
          ? deleteSection(s, hero.id)
          : updateNode(s, hero.id, words.id, () => null),
      );
      expect(two.editing()).toBeNull();
      expect(siteEditorState().selection).toBeNull();
      expect(document.activeElement).toBe(held());
      const site = two.site();
      const heard = vi.fn();
      window.addEventListener('keydown', heard);
      // Even with something selected again meanwhile.
      act(() => setSiteEditor({ selection: { sectionId: features.id } }));
      for (const k of SHORTCUTS) key(k);
      window.removeEventListener('keydown', heard);
      expect(heard).not.toHaveBeenCalled();
      expect(two.site()).toBe(site);
      expect(two.steps()).toBe(false);
      // The toast Undo uses: what was typed is gone with the words.
      expect(sayEditLeft).toHaveBeenCalledTimes(1);
      // A press gives the keys back.
      act(() => void window.dispatchEvent(new Event('pointerdown')));
      expect(held()).toBeNull();
      key({ key: 'Delete' });
      expect(two.site().sections).toHaveLength(site.sections.length - 1);
    });

  const LEFT: Record<string, (s: Site, p: ReturnType<typeof page>) => Site> = {
    'hidden at every size': (s, p) =>
      setNodeProps(s, p.hero.id, p.words.id, 'desktop', { hidden: true }),
    'hidden at the size shown': (s, p) =>
      setNodeProps(s, p.hero.id, p.words.id, 'phone', { hidden: true }),
    'on another page': (s, p) => {
      const { site, pageId } = addPage(s, 'Other');
      return placeSection(site, p.hero.id, pageId!, 0);
    },
  };
  it.each(Object.keys(LEFT))(
    'keeps what was typed when the words are still on the site, %s',
    (how) => {
      const t = typing();
      // jsdom lays nothing out: what the browser would say of words their own rule hides.
      Object.defineProperty(HTMLElement.prototype, 'checkVisibility', {
        configurable: true,
        value: () => how !== 'hidden at the size shown',
      });
      t.two.other((s) => LEFT[how]!(s, t));
      delete (HTMLElement.prototype as { checkVisibility?: unknown }).checkVisibility;
      expect(t.two.editing()).toBeNull();
      expect(t.two.saved(t.words.id)!.text).toBe('Hello there');
      expect(document.activeElement).toBe(held());
      expect(sayEditLeft).not.toHaveBeenCalled();
    },
  );
});

describe('an input method is halfway through a word', () => {
  it('leaves the whole section as it is until the word is done, and draws the rest at once', () => {
    const { two, hero, features, beside, el, unbroken } = typing();
    const own = vi.fn();
    say(el, 'compositionstart');
    const watch = new MutationObserver(own);
    watch.observe(two.section(hero.id), {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    const title = nodesOf(features.root).find((n) => n.type === 'text')!;
    two.other((s) => setNodeProps(s, hero.id, beside.id, 'desktop', { text: 'Theirs beside' }));
    two.other((s) => setNodeProps(s, features.id, title.id, 'desktop', { text: 'Elsewhere' }));
    expect(watch.takeRecords()).toEqual([]);
    expect(own).not.toHaveBeenCalled();
    watch.disconnect();
    expect(two.node(title.id).textContent).toBe('Elsewhere');
    unbroken();
    say(el, 'compositionend');
    expect(two.node(beside.id).textContent).toBe('Theirs beside');
    unbroken();
  });

  it('ends typing after the word when the section was deleted meanwhile', () => {
    const { two, hero, el, unbroken } = typing();
    say(el, 'compositionstart');
    two.other((s) => deleteSection(s, hero.id));
    unbroken();
    expect(two.section(hero.id).nextElementSibling).not.toBeNull();
    say(el, 'compositionend');
    expect(two.section(hero.id)).toBeNull();
    expect(document.activeElement).toBe(held());
  });
});
