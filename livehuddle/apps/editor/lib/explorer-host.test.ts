// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { parseCollabDeepLink } from './collab-deep-link';
import {
  itemHref,
  newDocumentHref,
  openNewDocument,
  shareUrl,
  teamsOfToken,
} from './explorer-host';

const assigned = vi.hoisted(() => vi.fn());
vi.mock('@liveworkspace/workbench/lib/app-location', () => ({ assignAppLocation: assigned }));

describe('explorer host', () => {
  it('copies a share link as the address whose page head names the canvas', () => {
    const url = shareUrl({ code: 'ABCD2345', itemId: 'p1' } as never, { id: 'p1' } as never);
    expect(url).toBe(`${window.location.origin}/document/shared?s=ABCD2345`);
  });

  it('opens a canvas here and another app’s item on its own site', () => {
    expect(itemHref({ id: 'p1', app: 'livehuddle', sharedVia: null } as never)).toBe(
      '/document/p1',
    );
    const elsewhere = itemHref({ id: 'd1', app: 'livedocuments', sharedVia: 'CODE' } as never);
    expect(elsewhere).toMatch(/^https?:\/\//);
    expect(elsewhere.endsWith('/d1?s=CODE')).toBe(true);
  });

  it('links an Inbox row the way the editor reads it back', () => {
    const doc = { id: 'p1', app: 'livehuddle', sharedVia: null } as never;
    const hashOf = (href: string) => href.slice(href.indexOf('#'));
    const action = itemHref(doc, { tabId: 't 1', elementId: 'e1', open: 'action' });
    expect(action).toBe('/document/p1#t=t+1&el=e1&open=action');
    expect(parseCollabDeepLink(hashOf(action))).toEqual({
      at: { tabId: 't 1', elementId: 'e1' },
      open: 'action',
    });
    // A tab: a plain tab pin.
    expect(itemHref(doc, { tabId: 'b1' })).toBe('/document/p1#t=b1');
  });

  it('files New where it was pressed', () => {
    expect(newDocumentHref(null)).toBe('/new');
    expect(newDocumentHref({ folderId: 'f1', teamId: null })).toBe('/new?folder=f1');
    // Start a Meeting (docs/specs/012-collaboration/meetings.md).
    expect(newDocumentHref({ folderId: 'f1', teamId: null }, 'meeting')).toBe(
      '/new?as=meeting&folder=f1',
    );
  });

  // docs/specs/007-editor/new-document-route.md: /new hands off in place, so its page is still there under a Space it
  // has just made, and a move to /new?as=meeting inside it changes the address alone.
  it('loads /new afresh for a New from the editor, so it makes another beside the open Space', () => {
    openNewDocument({ folderId: null, teamId: null }, 'meeting');
    expect(assigned.mock.calls).toEqual([['/new?as=meeting']]);
  });

  it('reads teams from a token, none from a guest or a bad one', () => {
    const claims = btoa(JSON.stringify({ teams: [{ id: 't1', name: 'Atlas' }, { id: 2 }] }));
    expect(teamsOfToken(`h.${claims}.s`)).toEqual([{ id: 't1', name: 'Atlas' }]);
    expect(teamsOfToken(null)).toEqual([]);
    expect(teamsOfToken('x.y.z')).toEqual([]);
  });
});

describe('explorer help', () => {
  it('gives each view its article, the Library pages included, and Invites none', async () => {
    const { explorerHelpHref } = await import('./explorer-host');
    expect(explorerHelpHref({ kind: 'home' })).toBe('/help/explorer/home/');
    expect(explorerHelpHref({ kind: 'gallery' })).toBe('/help/explorer/image-gallery/');
    // Shape Libraries left livehuddle (Work Tracker #423, part 4): no article to point at.
    expect(explorerHelpHref({ kind: 'shape-libraries' })).toBeUndefined();
    expect(explorerHelpHref({ kind: 'invites' })).toBeUndefined();
  });
});
