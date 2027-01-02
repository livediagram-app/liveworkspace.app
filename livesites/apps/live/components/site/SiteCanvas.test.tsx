// @vitest-environment jsdom
// The site on the canvas, driven through its real frame (docs/specs/004-interface-design/site-editor.md "The canvas"):
// a press selects one level in, a double press types, a right-click opens the section menu, comment mode opens a
// thread, a card drops where the line says, and what the pointer is over is outlined.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useLayoutEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Element as DocElement, Tab } from '@livesites/design';
import {
  insertSection,
  newSectionThreadHost,
  setNodeProps,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite, buildSection, kindLabel } from '@livesites/templates/site';
import { EditorContext } from '@/app/site/[id]/EditorContext';
import { VARIANT_DRAG_TYPE } from './library/library-model';
import { CUSTOM_DEVICE, DEFAULT_FRAME } from './devices';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from './site-editor-store';

const fit = vi.fn();
const glide = vi.fn();
const reveal = vi.fn();
vi.mock('./site-view', async (orig) => {
  const view = { fit, section: glide, reveal, step: vi.fn() };
  return { ...(await orig<object>()), useSiteView: () => view };
});
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./site-fonts-settled', () => ({ useFontsSettled: () => true }));

const { PLACE_WAIT_MS, SiteCanvas } = await import('./SiteCanvas');

type Level = 'edit' | 'view';
let tab: Tab;
/** The canvas in an editor whose commits land on its own tab, as the real one's do. */
function Harness({ level = 'edit' as Level, takePart = true }) {
  const [tabs, setTabs] = useState<Tab[]>([tab]);
  useLayoutEffect(() => {
    tab = tabs[0]!;
  }, [tabs]);
  const ctx = {
    activeTab: tabs[0],
    commitTabs: (fn: (ts: Tab[]) => Tab[]) => setTabs(fn),
    can: { level, takePart },
    isReadOnly: level !== 'edit',
    embedMode: false,
    sessionCommunity: null,
    selfParticipant: { id: 'me', name: 'Me', color: '#000000' },
  };
  return (
    <EditorContext.Provider value={ctx as never}>
      <SiteCanvas zoom={1} />
    </EditorContext.Provider>
  );
}

const nodes = (n: SiteNode): SiteNode[] => [n, ...(n.children ?? []).flatMap(nodes)];
function twoSections() {
  const base = blankSite('Shop');
  const pageId = base.pages[0]!.id;
  let site: Site = base;
  for (const s of site.sections.filter((x) => x.pageId === pageId))
    site = { ...site, sections: site.sections.filter((x) => x !== s) };
  const hero = buildSection('hero.centred');
  const features = buildSection('features.grid');
  site = insertSection(insertSection(site, pageId, hero), pageId, features);
  const words = nodes(hero.root).find((n) => n.type === 'text')!;
  return { site, pageId, hero, features, words };
}
const setTab = (site: Site, elements: DocElement[] = []) => {
  tab = { id: 't', name: 'Site', elements, site };
};
const root = () => document.querySelector('[data-site-frame]')!.shadowRoot!;
const sectionEl = (id: string) => root().querySelector<HTMLElement>(`[data-section="${id}"]`)!;
const nodeEl = (id: string) => root().querySelector<HTMLElement>(`[data-node="${id}"]`)!;
const chrome = () => [...root().querySelectorAll('style')].map((s) => s.textContent).join('\n');
const inPage = () => tab.site!.sections.filter((s) => s.pageId === tab.site!.pages[0]!.id);

beforeEach(() => {
  resetSiteEditorForTests();
  setSiteEditor({ placed: true });
  vi.clearAllMocks();
  // jsdom has no innerText: as a browser's does, it gives the words as the style shows them, so a line styled in
  // capitals reads in capitals.
  Object.defineProperty(HTMLElement.prototype, 'innerText', {
    configurable: true,
    get(this: HTMLElement) {
      const words = this.textContent ?? '';
      return this.classList.contains('ls-t-eyebrow') ? words.toUpperCase() : words;
    },
    set(this: HTMLElement, v: string) {
      this.textContent = v;
    },
  });
  if (!globalThis.CSS?.escape) vi.stubGlobal('CSS', { escape: (s: string) => s });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { innerText?: string }).innerText;
});

describe('words styled in capitals', () => {
  /** A page whose small line above the heading holds `text`, opened for typing. */
  function openEyebrow(text: string, props: SiteNode['props'] = { textStyle: 'eyebrow' }) {
    const { site, hero, words } = twoSections();
    const made = setNodeProps(site, hero.id, words.id, 'desktop', { ...props, text });
    setTab(made);
    render(<Harness />);
    fireEvent.doubleClick(nodeEl(words.id), { clientX: 5, clientY: 5 });
    const savedText = () => nodes(inPage()[0]!.root).find((n) => n.id === words.id)!.props.text;
    return { made, el: nodeEl(words.id), id: words.id, savedText };
  }
  const leave = (el: HTMLElement) => act(() => void el.dispatchEvent(new FocusEvent('blur')));

  it('saves what was typed as it was typed, still drawn in the style’s capitals', () => {
    const { el, id, savedText } = openEyebrow('Our story');
    el.textContent = 'r1 away';
    leave(el);
    expect(savedText()).toBe('r1 away');
    expect(nodeEl(id).classList.contains('ls-t-eyebrow')).toBe(true);
    expect(nodeEl(id).textContent).toBe('r1 away');
  });

  it('keeps the line breaks and blank lines typed', () => {
    const { el, savedText } = openEyebrow('Our story');
    el.innerHTML = 'one\ntwo<div><br></div><div>three</div>';
    leave(el);
    expect(savedText()).toBe('one\ntwo\n\nthree');
  });

  it('changes nothing when left without typing, even words with spaces the page does not draw', () => {
    const { el, made } = openEyebrow(' Our  story ');
    leave(el);
    expect(siteEditorState().editing).toBeNull();
    expect(tab.site).toBe(made);
  });

  it('puts back the words in their own capitals on Escape', () => {
    const { el, id, made } = openEyebrow('Our story');
    el.textContent = 'Nope';
    fireEvent.keyDown(el, { key: 'Escape' });
    expect(nodeEl(id).textContent).toBe('Our story');
    expect(tab.site).toBe(made);
  });

  it('lets the words being typed be selected, which the canvas round them does not', () => {
    const { el } = openEyebrow('Our story');
    expect(chrome()).toContain('[contenteditable]{-webkit-user-select:text;user-select:text}');
    // The canvas cancels a selection's start it hears of: it hears of none from these words until they are left.
    const heard = vi.fn();
    document.addEventListener('selectstart', heard);
    // A drag's starts in the words; Chromium's Mod+A starts at the shadow root's host.
    const host = (el.getRootNode() as ShadowRoot).host;
    const start = () => {
      for (const at of [el, host])
        at.dispatchEvent(new Event('selectstart', { bubbles: true, composed: true }));
    };
    start();
    expect(heard).not.toHaveBeenCalled();
    leave(el);
    start();
    expect(heard).toHaveBeenCalledTimes(2);
    document.removeEventListener('selectstart', heard);
  });

  it('puts back what is drawn among the words on Escape: a Rise heading’s words', () => {
    const { el, id, made } = openEyebrow('Fresh bread', {
      textStyle: 'h1',
      anim: { effect: 'rise' },
    });
    const drawn = el.innerHTML;
    expect(drawn).toContain('ls-w');
    el.textContent = 'Nope';
    fireEvent.keyDown(el, { key: 'Escape' });
    expect(nodeEl(id).innerHTML).toBe(drawn);
    expect(tab.site).toBe(made);
  });
});

describe('pressing the page', () => {
  it('selects the section first, then the part pressed', () => {
    const { site, pageId, hero, words } = twoSections();
    setTab(site);
    render(<Harness />);
    fireEvent.pointerDown(nodeEl(words.id), { button: 0, clientX: 5, clientY: 5, detail: 1 });
    expect(siteEditorState().selection?.sectionId).toBe(hero.id);
    expect(siteEditorState().selection?.nodeId).toBeUndefined();
    expect(siteEditorState().pageId).toBe(pageId);
    expect(chrome()).toContain(`[data-section="${hero.id}"]::after{border-color:#0891b2}`);
    // Elsewhere on the page, so it is a second press and not a double one.
    fireEvent.pointerDown(nodeEl(words.id), { button: 0, clientX: 90, clientY: 90, detail: 1 });
    expect(siteEditorState().selection?.nodeId).toBeTruthy();
    expect(siteEditorState().editing).toBeNull();
  });

  it('types into words on a double press, and commits them as the page’s own at every size', () => {
    const { site, hero, words } = twoSections();
    setTab(site);
    render(<Harness />);
    fireEvent.doubleClick(nodeEl(words.id), { clientX: 5, clientY: 5 });
    expect(siteEditorState().editing).toEqual({ sectionId: hero.id, nodeId: words.id });
    const el = nodeEl(words.id);
    expect(el.contentEditable).toBe('plaintext-only');
    el.innerText = 'Fresh bread daily';
    act(() => void el.dispatchEvent(new FocusEvent('blur')));
    expect(siteEditorState().editing).toBeNull();
    const saved = nodes(inPage()[0]!.root).find((n) => n.id === words.id)!;
    expect(saved.props.text).toBe('Fresh bread daily');
  });

  it('puts the words back on Escape and changes nothing', () => {
    const { site, words } = twoSections();
    setTab(site);
    render(<Harness />);
    const before = nodeEl(words.id).textContent;
    fireEvent.doubleClick(nodeEl(words.id), { clientX: 5, clientY: 5 });
    const el = nodeEl(words.id);
    el.innerText = 'Nope';
    fireEvent.keyDown(el, { key: 'Escape' });
    expect(nodeEl(words.id).textContent).toBe(before);
    expect(siteEditorState().editing).toBeNull();
    expect(tab.site).toBe(site);
  });

  it('counts a second press close in time and place as a double press of what the first picked', () => {
    const { site, hero, words } = twoSections();
    setTab(site);
    render(<Harness />);
    fireEvent.pointerDown(nodeEl(words.id), { button: 0, clientX: 5, clientY: 5, detail: 1 });
    fireEvent.pointerDown(nodeEl(words.id), { button: 0, clientX: 6, clientY: 6, detail: 1 });
    expect(siteEditorState().editing).toEqual({ sectionId: hero.id, nodeId: words.id });
  });

  it('still opens the words when the second press lands on a panel that opened under the pointer', () => {
    const { site, hero, words } = twoSections();
    setTab(site);
    const onPanel = vi.fn();
    render(
      <>
        <Harness />
        <button type="button" onPointerDown={onPanel} onClick={onPanel}>
          Panel
        </button>
      </>,
    );
    const panel = screen.getByRole('button', { name: 'Panel' });
    fireEvent.pointerDown(nodeEl(words.id), { button: 0, clientX: 5, clientY: 5, detail: 1 });
    fireEvent.pointerDown(panel, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.click(panel, { clientX: 5, clientY: 5 });
    fireEvent.doubleClick(panel, { clientX: 5, clientY: 5 });
    expect(onPanel).not.toHaveBeenCalled();
    expect(siteEditorState().editing).toEqual({ sectionId: hero.id, nodeId: words.id });
    // The gesture is over: the panel hears its next press.
    fireEvent.pointerDown(panel, { button: 0, clientX: 200, clientY: 200 });
    expect(onPanel).toHaveBeenCalledTimes(1);
  });

  it('selects but never types for a Viewer', () => {
    const { site, words } = twoSections();
    setTab(site);
    render(<Harness level="view" takePart={false} />);
    fireEvent.doubleClick(nodeEl(words.id), { clientX: 5, clientY: 5 });
    expect(siteEditorState().selection?.nodeId).toBe(words.id);
    expect(siteEditorState().editing).toBeNull();
  });

  it('takes focus back from a panel, and never follows a link in the site', () => {
    const { site, words } = twoSections();
    setTab(site);
    render(
      <>
        <Harness />
        <input aria-label="Field" />
      </>,
    );
    screen.getByLabelText('Field').focus();
    fireEvent.pointerDown(nodeEl(words.id), { button: 0, clientX: 5, clientY: 5 });
    expect(document.activeElement).toBe(document.body);
    expect(fireEvent.click(nodeEl(words.id))).toBe(false);
  });
});

describe('hover and the section menu', () => {
  it('outlines the section a press would select, offers Add Section, and lets both go', () => {
    const { site, features } = twoSections();
    setTab(site);
    const { container } = render(<Harness />);
    fireEvent.pointerOver(sectionEl(features.id));
    expect(chrome()).toContain(`[data-section="${features.id}"]::after{border-color:#0891b288}`);
    expect(container.querySelector('[data-site-frame-wrap]')!.textContent).toMatch(/Add Section/);
    fireEvent.pointerLeave(container.querySelector('[data-site-frame]')!);
    expect(chrome()).not.toContain('::after{border-color:#0891b288}');
    fireEvent.pointerLeave(container.querySelector('[data-site-frame-wrap]')!);
    expect(container.querySelector('[data-site-frame-wrap]')!.textContent).not.toMatch(
      /Add Section/,
    );
  });

  it('outlines the part inside a selected section', () => {
    const { site, hero, words } = twoSections();
    setTab(site);
    setSiteEditor({ selection: { sectionId: hero.id } });
    render(<Harness />);
    fireEvent.pointerOver(nodeEl(words.id));
    expect(chrome()).toMatch(/\[data-node="[^"]+"\]\{outline:1px solid #0891b288/);
  });

  it('opens the section menu at the pointer on a right-click', () => {
    const { site, pageId, features } = twoSections();
    setTab(site);
    render(<Harness />);
    expect(fireEvent.contextMenu(sectionEl(features.id), { clientX: 40, clientY: 60 })).toBe(false);
    expect(siteEditorState().menu).toEqual({
      sectionId: features.id,
      pageId,
      frame: 'desktop',
      x: 40,
      y: 60,
    });
    expect(siteEditorState().selection).toEqual({ sectionId: features.id });
  });
});

describe('comments', () => {
  it('opens the pressed section’s thread in comment mode, under the comment cursor', () => {
    const { site, pageId, features } = twoSections();
    setTab(site);
    setSiteEditor({ commenting: true });
    render(<Harness />);
    expect(chrome()).toContain('data:image/svg+xml');
    fireEvent.pointerDown(sectionEl(features.id), { button: 0, clientX: 5, clientY: 5 });
    expect(siteEditorState().thread).toEqual({ sectionId: features.id, pageId, frame: 'desktop' });
    expect(siteEditorState().commenting).toBe(false);
    expect(glide).toHaveBeenCalledWith(pageId, features.id, 'desktop');
    // The open thread has a pin to sit beside, though nobody has commented yet.
    const pin = screen.getByRole('button', { name: `Comments on ${kindLabel('features')}` });
    expect(pin.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(pin);
    expect(siteEditorState().thread).toBeNull();
  });

  it('pins an open thread with its count and latest commenter, and not a resolved one', () => {
    const { site, pageId, hero, features } = twoSections();
    const say = (authorName: string, createdAt: number) => ({
      id: `c${createdAt}`,
      text: 'Hi',
      authorId: authorName,
      authorName,
      authorColor: '#112233',
      createdAt,
    });
    const host = (id: string, thread: object) => ({
      ...newSectionThreadHost(site, id, kindLabel, pageId)!,
      commentThread: thread,
    });
    setTab(site, [
      host(hero.id, { resolved: false, comments: [say('Ada Byron', 2), say('Bo', 1)] }),
      host(features.id, { resolved: true, comments: [say('Bo', 3)] }),
    ] as unknown as DocElement[]);
    render(<Harness />);
    const pins = document.querySelectorAll('[data-section-pin]');
    expect(pins).toHaveLength(1);
    expect(pins[0]!.getAttribute('aria-label')).toBe(
      `2 comments on ${kindLabel('hero')}, latest from Ada Byron`,
    );
    fireEvent.click(pins[0]!);
    expect(siteEditorState().thread?.sectionId).toBe(hero.id);
  });
});

describe('dropping a card from the category bar', () => {
  const transfer = (types: string[], id = 'cta.centred') => ({
    types,
    getData: (t: string) => (types.includes(t) ? id : ''),
  });

  it('says where it lands, clears when it leaves, and inserts it there', () => {
    const { site } = twoSections();
    setTab(site);
    const { container } = render(<Harness />);
    const wrap = container.querySelector('[data-site-frame-wrap]')!;
    const dataTransfer = transfer([VARIANT_DRAG_TYPE]);
    fireEvent.dragOver(wrap, { dataTransfer, clientY: 10 });
    expect(container.querySelector('[data-site-drop-marker]')!.textContent).toBe(
      'Drops at the End',
    );
    fireEvent.dragLeave(wrap, { dataTransfer });
    expect(container.querySelector('[data-site-drop-marker]')).toBeNull();
    fireEvent.drop(wrap, { dataTransfer, clientY: 10 });
    expect(inPage().map((s) => s.kind)).toEqual(['hero', 'features', 'cta']);
  });

  it('ignores a file, and anything at all from a Viewer', () => {
    const { site } = twoSections();
    setTab(site);
    const first = render(<Harness />);
    const wrap = () => document.querySelector('[data-site-frame-wrap]')!;
    fireEvent.dragOver(wrap(), { dataTransfer: transfer(['Files']) });
    expect(document.querySelector('[data-site-drop-marker]')).toBeNull();
    first.unmount();
    render(<Harness level="view" takePart={false} />);
    fireEvent.drop(wrap(), { dataTransfer: transfer([VARIANT_DRAG_TYPE]) });
    expect(tab.site).toBe(site);
  });
});

describe('what the frame draws', () => {
  it('redraws only the section an edit changed', () => {
    const { site, hero, features, words } = twoSections();
    setTab(site);
    render(<Harness />);
    const heroBefore = sectionEl(hero.id);
    const featuresBefore = sectionEl(features.id);
    fireEvent.doubleClick(nodeEl(words.id), { clientX: 5, clientY: 5 });
    const el = nodeEl(words.id);
    el.innerText = 'New words';
    fireEvent.keyDown(el, { key: 'Enter' });
    act(() => void el.dispatchEvent(new FocusEvent('blur')));
    expect(sectionEl(features.id)).toBe(featuresBefore);
    expect(sectionEl(hero.id)).not.toBe(heroBefore);
    expect(nodeEl(words.id).textContent).toContain('New words');
  });

  it('names the page and its device, takes no Tab stops and marks the fold on Custom’s plain sheet', () => {
    const { site, pageId } = twoSections();
    setTab(site);
    setSiteEditor({ frame: { ...DEFAULT_FRAME, device: CUSTOM_DEVICE } });
    const { container } = render(<Harness />);
    expect(screen.getByRole('region', { name: /at Desktop Width/ })).toBeTruthy();
    expect(container.querySelector(`[data-site-page-label="${pageId}"]`)!.textContent).toContain(
      site.pages[0]!.title,
    );
    expect(container.querySelector('[data-site-fold]')).not.toBeNull();
    expect(container.querySelector('[data-site-sheet="plain"]')).not.toBeNull();
    for (const link of root().querySelectorAll('a[href],button'))
      expect(link.getAttribute('tabindex')).toBe('-1');
  });

  it('draws a section hidden at this size faded with its tag, not left out', () => {
    const { site, features } = twoSections();
    setTab(setNodeProps(site, features.id, features.root.id, 'desktop', { hidden: true }));
    render(<Harness />);
    expect(sectionEl(features.id)).not.toBeNull();
    expect(root().textContent).toContain('Hidden');
  });

  it('draws nothing without a site, and the held Compare site read only', () => {
    const { site, words } = twoSections();
    const { site: _gone, ...bare } = { id: 't', name: 'Site', elements: [], site };
    tab = bare;
    const none = render(<Harness />);
    expect(none.container.querySelector('[data-site-canvas]')).toBeNull();
    none.unmount();
    setTab(blankSite('Now'));
    setSiteEditor({ compare: site });
    render(<Harness />);
    fireEvent.doubleClick(nodeEl(words.id), { clientX: 5, clientY: 5 });
    expect(siteEditorState().editing).toBeNull();
  });

  it('waits unseen for the opening Fit, but never for long', () => {
    vi.useFakeTimers();
    setSiteEditor({ placed: false });
    setTab(twoSections().site);
    const { container } = render(<Harness />);
    expect(container.querySelector('[data-site-unplaced]')).not.toBeNull();
    act(() => void vi.advanceTimersByTime(PLACE_WAIT_MS));
    expect(container.querySelector('[data-site-unplaced]')).toBeNull();
  });

  it('fits the page again when the device changes', async () => {
    const { switchFrame } = await import('./site-frame');
    const { site, pageId } = twoSections();
    setTab(site);
    render(<Harness />);
    expect(fit).not.toHaveBeenCalled();
    act(() => switchFrame('phone'));
    await vi.waitFor(() => expect(fit).toHaveBeenCalledWith(pageId));
    expect(screen.getByRole('region', { name: /at Phone Width/ })).toBeTruthy();
  });
});
