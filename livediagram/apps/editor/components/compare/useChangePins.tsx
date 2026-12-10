'use client';

// An agent's changes on History's rail (docs/specs/013-workspace/history.md "Changes on the rail, and Compare";
// blueprint CV13): each changeset of the open document a pin at when it was made, counted among the day's events, with
// the sparkle, its summary, who it credits, its tab and what it did, and Compare (that tab, before the change against
// now). Read once each time History opens.
import { useEffect, useMemo, useState } from 'react';
import type { ChangesetSummary } from '@livediagram/api-schema';
import type { HistoryPin } from '@liveworkspace/explorer';
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@liveworkspace/ui';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { apiListChangesets } from '@/lib/api-client';
import { openCompare } from './compare-store';

const SparkleIcon = lucideGlyph(lucideSparkles, 15);

const TIME = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

/** What a change did, in words: "3 added, 1 changed". */
export function countsWords(c: ChangesetSummary['counts']): string {
  const parts = [
    c.added ? `${c.added} added` : null,
    c.changed ? `${c.changed} changed` : null,
    c.removed ? `${c.removed} removed` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'No elements changed';
}

/** A changeset as a pin on History's rail. */
export function changePin(
  change: ChangesetSummary,
  tabName: string | null,
  compare: (change: ChangesetSummary) => void,
): HistoryPin {
  const who = change.credit ?? change.author.name;
  const title = change.summary ?? `${who}’s change`;
  return {
    key: `change:${change.id}`,
    at: change.createdAt,
    counts: 'event',
    render: (last) => (
      <li data-history-change={change.id} className="relative flex gap-3 pb-4">
        {last ? null : (
          <span
            aria-hidden
            className="absolute bottom-0 left-4 top-8 w-px bg-slate-200 dark:bg-slate-700/70"
          />
        )}
        <span
          aria-hidden
          className="relative z-[1] mt-1.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700 ring-4 ring-white dark:bg-violet-500/15 dark:text-violet-300 dark:ring-slate-900"
        >
          <SparkleIcon />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-700 dark:text-violet-300">
            {change.revertOf ? 'AI Change Reverted' : 'AI Change'}
          </p>
          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{title}</p>
          <p className="truncate text-xs text-slate-600 dark:text-slate-300">
            {[who, tabName, countsWords(change.counts), TIME.format(change.createdAt)]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {tabName ? (
            <Button
              variant="ghost"
              size="xs"
              className="-ml-2 mt-1"
              aria-label={`Compare ${tabName} before ${title} with now`}
              onClick={() => compare(change)}
            >
              Compare
            </Button>
          ) : null}
        </div>
      </li>
    ),
  };
}

/** History's change pins for the open document, read each time History opens (this hook mounts with it). */
export function useChangePins(): readonly HistoryPin[] {
  const { documentId, selfParticipant, sessionShareCode, tabs } = useEditorContext();
  const selfId = selfParticipant.id !== 'self' ? selfParticipant.id : null;
  const [changes, setChanges] = useState<ChangesetSummary[]>([]);
  useEffect(() => {
    if (!documentId || !selfId) return;
    let live = true;
    apiListChangesets(selfId, documentId, sessionShareCode).then(
      (listed) => {
        if (live) setChanges(listed);
      },
      // History draws without them: the timeline is the index's, and a failed read only hides the pins.
      (err: unknown) => console.warn('[compare] pins-failed', err),
    );
    return () => {
      live = false;
    };
  }, [documentId, selfId, sessionShareCode]);
  return useMemo(() => {
    const names = new Map(tabs.map((t) => [t.id, t.name]));
    return changes.map((c) =>
      changePin(c, names.get(c.tabId) ?? null, (change) =>
        openCompare({ tabId: change.tabId, from: { kind: 'change', id: change.id } }),
      ),
    );
  }, [changes, tabs]);
}
