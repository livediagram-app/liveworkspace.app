// @vitest-environment jsdom
// Publish (docs/specs/040-publishing/blueprints/publish-panel.md "Wiring"): an Editor on a cloud site gets the pill in
// the corner card's lead actions, the host beside it and the strip's line in the tab bar; a Participant, a Viewer and
// an Offline site get none of them.
import { Children, isValidElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PublishHost } from '@/components/publish/PublishHost';
import { PublishPill } from '@/components/publish/PublishPill';
import { PublishStatusLine } from '@/components/publish/PublishStatusLine';
import { editorViewFooter, editorViewHeader } from './editor-view-bars';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

type Ctx = Parameters<typeof editorViewHeader>[0];

const ctxAs = (level: string): Ctx =>
  ({
    zenMode: false,
    appChrome: true,
    embedMode: false,
    hydrated: true,
    designId: 'd1',
    designName: 'Harbour Bakery',
    designShareable: true,
    designTeamId: null,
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

/** Every element type in a tree of plain elements (not rendered). */
function typesIn(node: ReactNode, out: unknown[] = []): unknown[] {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;
    out.push(child.type);
    const props = child.props as Record<string, unknown>;
    for (const value of Object.values(props))
      if (isValidElement(value) || Array.isArray(value)) typesIn(value as ReactNode, out);
  });
  return out;
}

describe('Publish in the editor bars', () => {
  it("is an Editor's on a cloud site", () => {
    const head = typesIn(editorViewHeader(ctxAs('edit'), header(false)));
    expect(head).toContain(PublishPill);
    expect(head).toContain(PublishHost);
    // No bottom bar: where the site is live sits at the Pages sidebar's foot (SiteChromeControls).
    expect(editorViewFooter(ctxAs('edit'), footer(false))).toBeNull();
  });

  for (const level of ['participate', 'view']) {
    it(`is not a ${level === 'view' ? 'Viewer' : 'Participant'}'s`, () => {
      const head = typesIn(editorViewHeader(ctxAs(level), header(false)));
      expect(head).not.toContain(PublishPill);
      expect(head).not.toContain(PublishHost);
      expect(typesIn(editorViewFooter(ctxAs(level), footer(false)))).not.toContain(
        PublishStatusLine,
      );
    });
  }

  it('is not offered on an Offline site', () => {
    const head = typesIn(editorViewHeader(ctxAs('edit'), header(true)));
    expect(head).not.toContain(PublishPill);
    expect(typesIn(editorViewFooter(ctxAs('edit'), footer(true)))).not.toContain(PublishStatusLine);
  });
});
