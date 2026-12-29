// @vitest-environment jsdom
// Comments on a section (docs/specs/030-site/section-comments.md): who reads and who writes, the section menu's rows
// for each role, where a thread opens, the pins' layout, the Comments panel's names, C and Escape, and a thread
// started on two screens at once over the room.
import { beforeEach, describe, expect, it } from 'vitest';
import { createComment, type Element, type Tab } from '@livesites/design';
import {
  defaultSiteTheme,
  newSectionThreadHost,
  SITE_HEADER,
  type SectionThreadHost,
  type Site,
} from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { applyRoomOpToTabs } from '@/app/site/[id]/room-op-apply';
import { tabBroadcastOps } from '@/app/site/[id]/tab-broadcast-ops';
import { commentKeyStep, escapeStep } from '../site-keys';
import {
  SECTION_TOOLBAR_ROOM,
  clearShift,
  sectionShift,
  sectionToolbarRoom,
  textAboveAt,
} from '../site-view';
import { commentPopoverBox } from '@/components/panels/CommentThreadPopover';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';
import { commentRoles, openCount, threadPlace } from './useSectionThreads';
import { sectionMenuRows } from './SectionMenu';
import { pinTops } from './pin-layout';
import { DETACHED_SUFFIX, sectionThreadLabels, withoutThreadHosts } from './section-thread-rows';

const site = (): Site => ({
  v: 1,
  settings: { name: 'Harbour' },
  theme: defaultSiteTheme(),
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu' },
  ],
  sections: [
    {
      id: 'hdr',
      pageId: SITE_HEADER,
      kind: 'header',
      root: { id: 'r0', type: 'section', props: {} },
    },
    { id: 'a', pageId: 'home', kind: 'hero', root: { id: 'r1', type: 'section', props: {} } },
    { id: 'b', pageId: 'home', kind: 'pricing', root: { id: 'r2', type: 'section', props: {} } },
  ],
});

const author = { id: 'u1', name: 'Sam Reed', color: '#7c3aed' };
const withThread = (sectionId: string, texts: string[], resolved = false): SectionThreadHost => ({
  ...newSectionThreadHost(site(), sectionId, kindLabel)!,
  commentThread: { resolved, comments: texts.map((t) => createComment(t, author)) },
});

describe('share roles', () => {
  it('lets an Editor and a Participant comment, a Viewer read, and an embed or Community visitor neither', () => {
    expect(commentRoles({ embed: false, community: false, takePart: true })).toEqual({
      canRead: true,
      canComment: true,
    });
    expect(commentRoles({ embed: false, community: false, takePart: false })).toEqual({
      canRead: true,
      canComment: false,
    });
    expect(commentRoles({ embed: true, community: false, takePart: true }).canRead).toBe(false);
    expect(commentRoles({ embed: false, community: true, takePart: true }).canComment).toBe(false);
  });

  const section = site().sections[1]!;
  const rows = (facts: Parameters<typeof sectionMenuRows>[2]) =>
    sectionMenuRows(site(), section, facts).map((r) => r.label);
  it("gives an Editor's section menu the comment first, then the section's verbs", () => {
    expect(rows({ canEdit: true, canComment: true, canRead: true, hasThread: false })).toEqual([
      'Add Comment',
      'Duplicate',
      'Swap Layout',
      'Delete',
    ]);
  });
  it('leaves out a move past either end of the page, never a greyed one', () => {
    const base = site();
    const three = {
      ...base,
      sections: [...base.sections, { ...section, id: 's-two' }, { ...section, id: 's-three' }],
    };
    const facts = { canEdit: true, canComment: false, canRead: true, hasThread: false };
    const keys = (id: string) =>
      sectionMenuRows(
        three,
        three.sections.find((s) => s.id === id)!,
        facts,
      ).map((r) => r.key);
    expect(keys(section.id)).toEqual(['down', 'duplicate', 'swap', 'delete']);
    expect(keys('s-two')).toEqual(['up', 'down', 'duplicate', 'swap', 'delete']);
    expect(keys('s-three')).toEqual(['up', 'duplicate', 'swap', 'delete']);
    expect(sectionMenuRows(three, section, facts).every((r) => !r.disabled)).toBe(true);
  });
  it("gives a Participant's the comment alone, View Comments once it has a thread", () => {
    expect(rows({ canEdit: false, canComment: true, canRead: true, hasThread: false })).toEqual([
      'Add Comment',
    ]);
    expect(rows({ canEdit: false, canComment: true, canRead: true, hasThread: true })).toEqual([
      'View Comments',
    ]);
  });
  it("gives a Viewer's View Comments on a section with a thread, and nothing without", () => {
    expect(rows({ canEdit: false, canComment: false, canRead: true, hasThread: true })).toEqual([
      'View Comments',
    ]);
    expect(rows({ canEdit: false, canComment: false, canRead: true, hasThread: false })).toEqual(
      [],
    );
  });
  it("gives a header Swap Layout alone of the section's verbs", () => {
    const header = sectionMenuRows(site(), site().sections[0]!, {
      canEdit: true,
      canComment: true,
      canRead: true,
      hasThread: false,
    }).map((r) => r.key);
    expect(header).toEqual(['comment', 'swap']);
  });
});

describe('where a thread opens', () => {
  const now = { pageId: 'menu', breakpoint: 'phone' as const, phone: false };
  it("opens a page's section on its page, beside Desktop unless a frame is asked", () => {
    expect(threadPlace(site(), 'a', undefined, {}, now)).toEqual({
      pageId: 'home',
      frame: 'desktop',
    });
    expect(threadPlace(site(), 'a', undefined, { frame: 'tablet' }, now)).toEqual({
      pageId: 'home',
      frame: 'tablet',
    });
  });
  it('opens a header on the page asked, else the current one; on a phone in the frame drawn', () => {
    expect(threadPlace(site(), 'hdr', undefined, { pageId: 'home' }, now)?.pageId).toBe('home');
    expect(threadPlace(site(), 'hdr', undefined, {}, now)?.pageId).toBe('menu');
    expect(threadPlace(site(), 'hdr', undefined, {}, { ...now, phone: true })?.frame).toBe('phone');
  });
  it('opens a detached thread on its page while the site has it, else the first page', () => {
    const host = withThread('b', ['Hi']);
    const gone = { ...site(), sections: site().sections.filter((s) => s.id !== 'b') };
    expect(threadPlace(gone, 'b', host, {}, now)?.pageId).toBe('home');
    const pageGone = { ...gone, pages: gone.pages.filter((p) => p.id !== 'home') };
    expect(threadPlace(pageGone, 'b', host, {}, now)?.pageId).toBe('menu');
    expect(threadPlace(gone, 'b', undefined, {}, now)).toBeNull();
  });
});

describe('pins', () => {
  it("counts an open thread's comments, and none on a resolved one", () => {
    expect(openCount(withThread('a', ['One', 'Two']))).toBe(2);
    expect(openCount(withThread('a', ['One'], true))).toBe(0);
    expect(openCount(undefined)).toBe(0);
  });
  it('sits each pin below its section top at screen size, never over the one before', () => {
    expect(pinTops([{ sectionId: 'a', top: 0 }], 1)).toEqual([10]);
    expect(pinTops([{ sectionId: 'a', top: 0 }], 0.5)).toEqual([20]);
    const close = pinTops(
      [
        { sectionId: 'a', top: 0 },
        { sectionId: 'b', top: 5 },
      ],
      1,
    );
    expect(close[1]! - close[0]!).toBe(34);
  });
});

describe('the Comments panel and the canvas', () => {
  it('names a thread by its section now, and a detached one by its stored name', () => {
    const hosts = [withThread('a', ['x']), withThread('b', ['y'])] as Element[];
    const gone = { ...site(), sections: site().sections.filter((s) => s.id !== 'b') };
    const labels = sectionThreadLabels(gone, hosts);
    expect(labels.get('section-thread-a')).toBe('Hero on Home');
    expect(labels.get('section-thread-b')).toBe(`Pricing on Home${DETACHED_SUFFIX}`);
  });
  it('draws no host on a site tab, and leaves another tab alone', () => {
    const sticky = { id: 's', type: 'sticky', x: 0, y: 0, width: 1, height: 1 } as Element;
    const els = [sticky, withThread('a', ['x']) as Element];
    expect(withoutThreadHosts(els, true)).toEqual([sticky]);
    expect(withoutThreadHosts(els, false)).toBe(els);
    expect(withoutThreadHosts([sticky], true)).toEqual([sticky]);
  });
});

describe('keys', () => {
  beforeEach(() => resetSiteEditorForTests());
  it('C opens the selected section, else starts comment mode, and C again ends it', () => {
    expect(commentKeyStep({ selection: { sectionId: 'a' }, commenting: false })).toEqual({
      open: 'a',
    });
    expect(commentKeyStep({ selection: null, commenting: false })).toEqual({ commenting: true });
    expect(commentKeyStep({ selection: null, commenting: true })).toEqual({ commenting: false });
  });
  it('Escape closes the menu, then the thread, then comment mode, before the selection', () => {
    setSiteEditor({
      selection: { sectionId: 'a' },
      thread: { sectionId: 'a', pageId: 'home', frame: 'desktop' },
      commenting: true,
      menu: { sectionId: 'a', pageId: 'home', frame: 'desktop', x: 1, y: 1 },
    });
    const steps: unknown[] = [];
    for (let i = 0; i < 4; i++) {
      const step = escapeStep(siteEditorState());
      steps.push(step);
      if (step) setSiteEditor(step);
    }
    expect(steps).toEqual([
      { menu: null },
      { thread: null },
      { commenting: false },
      { selection: null },
    ]);
  });
});

describe('a thread started on two screens at once, over the room', () => {
  const tab = (elements: Element[]): Tab => ({ id: 't1', name: 'Site', elements, site: site() });

  it("keeps an Editor's own first comment and a Participant's the server relayed", () => {
    // The Editor's screen made the host with its comment.
    const mine = withThread('a', ['Mine']);
    let tabs = [tab([mine])];
    // The api made the host for a Participant: the room hears it bare, then the comment.
    const { commentThread: _t, ...bare } = newSectionThreadHost(site(), 'a', kindLabel)!;
    tabs = applyRoomOpToTabs(tabs, {
      kind: 'el',
      tabId: 't1',
      op: { kind: 'add', element: bare as Element, at: 0 },
    });
    const theirs = createComment('Theirs', { name: 'Priya', color: '#0f766e' });
    tabs = applyRoomOpToTabs(tabs, {
      kind: 'el-delta',
      tabId: 't1',
      elementId: 'section-thread-a',
      delta: { kind: 'comment-add', comment: theirs },
    });
    const host = tabs[0]!.elements.find((e) => e.id === 'section-thread-a') as SectionThreadHost;
    expect(tabs[0]!.elements).toHaveLength(1);
    expect(host.commentThread!.comments.map((c) => c.text)).toEqual(['Mine', 'Theirs']);
  });

  it("tells peers an Editor's new host as an element add, its thread in it", () => {
    const host = withThread('a', ['First']) as Element;
    const ops = tabBroadcastOps(tab([]), tab([host]));
    expect(ops).toEqual([{ kind: 'el', tabId: 't1', op: { kind: 'add', element: host, at: 0 } }]);
  });
});

describe('clear of the top chrome', () => {
  const canvas = { top: 0, height: 900 };
  it("moves a row's title and labels down only when the chrome covers them", () => {
    expect(clearShift(40, 0, 126)).toBe(86);
    expect(clearShift(140, 0, 126)).toBe(0);
  });
  it('leaves a section already between the chrome and the middle, uncovering its labels when that keeps it there', () => {
    expect(sectionShift(300, 200, canvas, 126)).toBe(0);
    expect(sectionShift(300, 100, canvas, 126)).toBe(26);
    expect(sectionShift(440, 20, canvas, 126)).toBe(0);
  });
  it('brings any other section to just under the chrome, from above or below', () => {
    expect(sectionShift(60, 20, canvas, 126)).toBe(66);
    expect(sectionShift(1400, 20, canvas, 126)).toBe(126 - 1400);
  });
  it("keeps a selected section's toolbar, which sits above it, clear of the chrome too", () => {
    const room = 46;
    // A section just under the chrome has no room above it for its toolbar: it comes down by the toolbar's height.
    expect(sectionShift(130, 20, canvas, 126, room)).toBe(126 + room - 130);
    // Already clear of the chrome and the toolbar: it stays.
    expect(sectionShift(300, 200, canvas, 126, room)).toBe(0);
    // Any other comes to the chrome plus the toolbar, so the toolbar's own top meets the chrome's foot.
    expect(sectionShift(60, 20, canvas, 126, room)).toBe(126 + room - 60);
    expect(sectionShift(1400, 20, canvas, 126, room)).toBe(126 + room - 1400);
  });
  it("never leaves a selected section's toolbar under the chrome, wherever the section was", () => {
    const room = 46;
    for (let top = -400; top <= 1600; top += 37) {
      const after = top + sectionShift(top, top - 30, canvas, 126, room);
      expect(after - room, `a section at ${top}`).toBeGreaterThanOrEqual(canvas.top + 126);
    }
  });
  it("measures the toolbar's room from the toolbar once it is drawn, else uses its allowance", () => {
    expect(sectionToolbarRoom()).toBe(SECTION_TOOLBAR_ROOM);
    const bar = document.createElement('div');
    bar.setAttribute('data-section-toolbar', '');
    bar.getBoundingClientRect = () => ({ height: 31.2 }) as DOMRect;
    document.body.append(bar);
    try {
      expect(sectionToolbarRoom()).toBe(32 + 6);
    } finally {
      bar.remove();
    }
  });
  it("knows where a row's screen-size text lands at another zoom: the band scales, the words do not", () => {
    // At 50%: a 40 px band (80 world px) and words 60 px tall above its foot, so 20 px above the row's top.
    const now = { band: 40, textAboveBandFoot: 60, zoom: 0.5 };
    expect(textAboveAt(now, 0.5)).toBe(20);
    expect(textAboveAt(now, 1)).toBe(60 - 80);
    // Under 1/6 the words stop growing, so they shrink with the zoom.
    expect(textAboveAt(now, 0.1)).toBeCloseTo(60 * 0.6 - 8);
  });
  it("keeps a thread's popover under the chrome", () => {
    const rect = { left: 100, right: 200, top: 30 };
    expect(commentPopoverBox(rect, 300, { width: 1440, height: 900 }).top).toBe(30);
    expect(commentPopoverBox(rect, 300, { width: 1440, height: 900 }, 126).top).toBe(126);
  });
});
