'use client';

// Where Compare Versions is drawn (docs/specs/013-workspace/compare-versions.md "Where it opens", "Share roles";
// blueprint CV5, CV8): the one host the editor mounts reads the compare store, brings the request's tab into view,
// and draws the view, whose code loads when it first opens. The points come from what this session may read: the
// tab's changes for anyone who may read it, the snapshots through the snapshots door (an Editor of the whole canvas).
// Revert This Change is offered to a session that may edit, the api's own rule.
import dynamic from 'next/dynamic';
import { useEffect, useMemo } from 'react';
import { useSnapshotsDoor } from '@liveworkspace/snapshots/ui';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useSelectTab } from '@/app/document/[id]/useSelectTab';
import { apiRevertChangeset } from '@/lib/api-client';
import { track } from '@/lib/telemetry';
import { closeCompare, useCompareRequest } from './compare-store';
import type { PointsSource } from './useComparePoints';

const CompareView = dynamic(() => import('./CompareView').then((m) => m.CompareView), {
  ssr: false,
});

export function CompareHost() {
  const request = useCompareRequest();
  const ctx = useEditorContext();
  const selectTab = useSelectTab();
  const door = useSnapshotsDoor();
  const { activeId, tabs, documentId, sessionShareCode, can, isReadOnly } = ctx;
  const ownerId =
    ctx.selfParticipant?.id && ctx.selfParticipant.id !== 'self' ? ctx.selfParticipant.id : null;
  const tabId = request?.tabId ?? null;
  const tab = tabId ? (tabs.find((t) => t.id === tabId) ?? null) : null;

  // The request's tab in view under it, so closing leaves the person where they compared.
  useEffect(() => {
    if (tabId && tab && tabId !== activeId) selectTab(tabId);
  }, [tabId, tab, activeId, selectTab]);
  // Counted once a view opens (Telemetry): never which point.
  useEffect(() => {
    if (request) track('UI', 'Opened', 'CompareVersions');
  }, [request]);
  // A tab that left the document while compared closes the view.
  useEffect(() => {
    if (request && !tab) closeCompare();
  }, [request, tab]);

  const snapshots = door?.door.api ?? null;
  const source = useMemo<PointsSource | null>(
    () =>
      documentId && ownerId && tabId
        ? { documentId, ownerId, shareCode: sessionShareCode, tabId, snapshots }
        : null,
    [documentId, ownerId, sessionShareCode, tabId, snapshots],
  );
  if (!request || !tab) return null;
  return (
    <CompareView
      key={`${request.tabId}:${request.from ? request.from.kind : 'newest'}:${request.from && 'id' in request.from ? request.from.id : ''}`}
      tab={tab}
      source={source}
      from={request.from}
      to={request.to}
      canRevert={can.level === 'edit' && !isReadOnly}
      onRevert={(id) => apiRevertChangeset(ownerId ?? '', documentId ?? '', id, sessionShareCode)}
      onReverted={() => track('UI', 'Reverted', 'CompareVersions')}
      onClose={closeCompare}
    />
  );
}
