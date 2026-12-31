// @vitest-environment jsdom
// Publish (docs/specs/040-publishing/blueprints/publish-panel.md "Wiring"): an owner and an Editor through a link on a
// cloud site get the pill in the corner card's lead actions and the host beside it; a Participant gets both to read
// only; a Viewer, a link to one tab and an Offline site get neither.
import { Children, isValidElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PublishHost } from '@/components/publish/PublishHost';
import { PublishPill } from '@/components/publish/PublishPill';
import { editorViewFooter, editorViewHeader } from './editor-view-bars';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

type Ctx = Parameters<typeof editorViewHeader>[0];

const ctxAs = (level: string, over: Record<string, unknown> = {}): Ctx =>
  ({
    zenMode: false,
    appChrome: true,
    embedMode: false,
    hydrated: true,
    siteId: 'd1',
    siteName: 'Harbour Bakery',
    siteShareable: true,
    siteTeamId: null,
    sessionCommunity: null,
    sessionShareCode: null,
    copying: false,
    workbench: null,
    can: { level, playPrototype: true },
    makeCopy: () => {},
    openSettingsOn: () => {},
    setShareDialogOpen: () => {},
    hasUnsavedChanges: () => false,
    tabs: [],
    activeTab: { id: 't1', elements: [], pages: [] },
    followMe: { followingId: null, followerCount: 0 },
    selfParticipant: { id: 'user-1', name: 'Thomas' },
    sessionTabScope: null,
    ...over,
  }) as unknown as Ctx;

const header = (isOffline: boolean) =>
  ({
    isOffline,
    headerCommunity: false,
    onTakeOffline: undefined,
    visibilityActions: undefined,
  }) as Parameters<typeof editorViewHeader>[1];
const footer = (isOffline: boolean) =>
  ({ isOffline, selectTab: () => {}, landscapeShown: true }) as unknown as Parameters<
    typeof editorViewFooter
  >[1];

type Drawn = { type: unknown; props: Record<string, unknown> };

/** Every element in a tree of plain elements (not rendered). */
function drawnIn(node: ReactNode, out: Drawn[] = []): Drawn[] {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as Record<string, unknown>;
    out.push({ type: child.type, props });
    for (const value of Object.values(props))
      if (isValidElement(value) || Array.isArray(value)) drawnIn(value as ReactNode, out);
  });
  return out;
}
const typesIn = (node: ReactNode) => drawnIn(node).map((d) => d.type);

describe('Publish in the editor bars', () => {
  it("is an Editor's on a cloud site", () => {
    const head = typesIn(editorViewHeader(ctxAs('edit'), header(false)));
    expect(head).toContain(PublishPill);
    expect(head).toContain(PublishHost);
    // No bottom bar: where the site stands is the corner card's Publish button's fill.
    expect(editorViewFooter(ctxAs('edit'), footer(false))).toBeNull();
  });

  const publishIn = (ctx: Ctx) => {
    const drawn = drawnIn(editorViewHeader(ctx, header(false)));
    return {
      pill: drawn.find((d) => d.type === PublishPill)?.props,
      host: drawn.find((d) => d.type === PublishHost)?.props,
    };
  };

  it('is to publish from for the owner and an Editor through a link', () => {
    for (const ctx of [ctxAs('edit'), ctxAs('edit', { sessionShareCode: 'code-e' })]) {
      const { pill, host } = publishIn(ctx);
      expect(pill).toEqual({ reader: false });
      expect(host).toMatchObject({ editor: true });
    }
  });

  it('is to read for a Participant', () => {
    const { pill, host } = publishIn(ctxAs('participate', { sessionShareCode: 'code-p' }));
    expect(pill).toEqual({ reader: true });
    expect(host).toMatchObject({ editor: false, shareCode: 'code-p' });
  });

  it("is not a Viewer's, nor a link to one tab's", () => {
    for (const ctx of [
      ctxAs('view', { sessionShareCode: 'code-v' }),
      ctxAs('participate', { sessionShareCode: 'code-t', sessionTabScope: 't1' }),
      ctxAs('edit', { sessionShareCode: 'code-t', sessionTabScope: 't1' }),
    ])
      expect(publishIn(ctx)).toEqual({ pill: undefined, host: undefined });
  });

  it('is not offered on an Offline site', () => {
    const head = typesIn(editorViewHeader(ctxAs('edit'), header(true)));
    expect(head).not.toContain(PublishPill);
  });
});
