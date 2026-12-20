// Comments on a section (docs/specs/030-site/section-comments.md): the thread host, its id and label, detached
// threads, and that no undo takes a host away.
import { describe, expect, it } from 'vitest';
import { graftLiveTabState } from '../comments';
import { applyParticipantOp } from '../participant-content';
import type { Element, Tab } from '../index';
import {
  defaultSiteTheme,
  isDetachedThread,
  isSectionThreadHost,
  newSectionThreadHost,
  sectionOfThreadId,
  sectionThreadHosts,
  sectionThreadId,
  SITE_HEADER,
  type Site,
} from './index';

const site = (): Site => ({
  v: 1,
  settings: { name: 'Harbour & Hearth' },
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
    { id: 's1', pageId: 'home', kind: 'hero', root: { id: 'r1', type: 'section', props: {} } },
    { id: 'm1', pageId: 'menu', kind: 'pricing', root: { id: 'r2', type: 'section', props: {} } },
  ],
});

const label = (kind: string) => kind.charAt(0).toUpperCase() + kind.slice(1);

describe('section thread ids', () => {
  it('names the host from the section alone, and reads the section back', () => {
    expect(sectionThreadId('s1')).toBe('section-thread-s1');
    expect(sectionOfThreadId('section-thread-s1')).toBe('s1');
    expect(sectionOfThreadId('s1')).toBeNull();
    expect(sectionOfThreadId('section-thread-')).toBeNull();
  });
});

describe('newSectionThreadHost', () => {
  it('makes an empty annotation anchored to the section and its page, named for lists', () => {
    const host = newSectionThreadHost(site(), 's1', label)!;
    expect(host).toMatchObject({
      id: 'section-thread-s1',
      type: 'annotation',
      siteAnchor: { pageId: 'home', sectionId: 's1' },
      label: 'Hero on Home',
    });
    expect(host.commentThread).toBeUndefined();
    expect(isSectionThreadHost(host)).toBe(true);
  });

  it('anchors a header to the page it was opened on, and names it by itself', () => {
    const host = newSectionThreadHost(site(), 'hdr', label, 'menu')!;
    expect(host.siteAnchor).toEqual({ pageId: 'menu', sectionId: 'hdr' });
    expect(host.label).toBe('Header');
  });

  it('makes nothing for a section the site does not hold', () => {
    expect(newSectionThreadHost(site(), 'gone', label)).toBeNull();
  });
});

describe('isSectionThreadHost', () => {
  it("is only an annotation whose id is its anchor section's", () => {
    const host = newSectionThreadHost(site(), 's1', label)!;
    expect(isSectionThreadHost({ ...host, id: 'x' } as Element)).toBe(false);
    expect(isSectionThreadHost({ ...host, type: 'sticky' } as unknown as Element)).toBe(false);
    const { siteAnchor: _a, ...bare } = host;
    expect(isSectionThreadHost(bare as Element)).toBe(false);
  });
});

describe('detached threads', () => {
  it('is detached once its section is gone, and on it again when it comes back', () => {
    const s = site();
    const host = newSectionThreadHost(s, 's1', label)!;
    expect(isDetachedThread(s, host)).toBe(false);
    const without = { ...s, sections: s.sections.filter((x) => x.id !== 's1') };
    expect(isDetachedThread(without, host)).toBe(true);
    expect(sectionThreadHosts([host]).get('s1')).toBe(host);
  });
});

describe('undo keeps a host', () => {
  const tab = (elements: Element[]): Tab =>
    ({ id: 't1', name: 'Site', elements, site: site() }) as unknown as Tab;

  it('restoring a tab from before a thread was started keeps its host and thread', () => {
    const host = {
      ...newSectionThreadHost(site(), 's1', label)!,
      commentThread: {
        resolved: false,
        comments: [
          { id: 'c1', text: 'Shorter?', createdAt: 1, authorName: 'Sam', authorColor: '#123456' },
        ],
      },
    } as Element;
    const live = [tab([host])];
    const restored = [tab([])];
    const [after] = graftLiveTabState(live, restored);
    expect(after!.elements).toEqual([host]);
  });

  it('changes nothing when the snapshot has the host already', () => {
    const host = newSectionThreadHost(site(), 's1', label)! as Element;
    const live = [tab([host])];
    const restored = [tab([host])];
    expect(graftLiveTabState(live, restored)[0]).toBe(restored[0]);
  });
});

describe('a Participant never writes a host through the room', () => {
  const tab = (elements: Element[]): Tab =>
    ({ id: 't1', name: 'Site', elements, site: site() }) as unknown as Tab;
  const host = () => newSectionThreadHost(site(), 's1', label)! as Element;

  it('refuses adding one, and takes it back off the sender', () => {
    const outcome = applyParticipantOp(tab([]), { kind: 'add', element: host(), at: 0 }, 'p1');
    expect(outcome).toMatchObject({
      result: 'refused',
      reason: 'not-addable',
      correction: { kind: 'remove', id: 'section-thread-s1' },
    });
  });

  it('refuses removing one, and puts it back', () => {
    const outcome = applyParticipantOp(
      tab([host()]),
      { kind: 'remove', id: 'section-thread-s1' },
      'p1',
    );
    expect(outcome).toMatchObject({ result: 'refused', reason: 'not-own' });
  });

  it('keeps its anchor and thread through an update', () => {
    const moved = {
      ...(host() as object),
      siteAnchor: { pageId: 'menu', sectionId: 'm1' },
    } as unknown as Element;
    const outcome = applyParticipantOp(tab([host()]), { kind: 'update', element: moved }, 'p1');
    expect(outcome.result === 'applied' && outcome.changed).toBe(false);
  });
});
