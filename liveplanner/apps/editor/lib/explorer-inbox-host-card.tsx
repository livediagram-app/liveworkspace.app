'use client';

// liveplanner's own Inbox card (liveworkspace/docs/specs/004-index/inbox-reading.md "In liveplanner, the open plan in
// place"): in the editor's Explorer panel, a row on the plan the editor has open draws the card from the editor's own
// plan, with no frame: the providers the board's card panel has, built from the editor's state as the card page builds
// them (components/inbox-card/InboxCardView.tsx), and InboxCardPanel. A row on any other plan is the card page framed,
// as on every other page. Loaded lazily by ./explorer-inbox-host.tsx, so the Inbox's first paint carries none of it.

import { useState } from 'react';
import type { InboxFocus, InboxItemViewEvents, InboxTarget } from '@liveworkspace/explorer';
import { PlanProvider } from '@/components/plan/PlanContext';
import {
  CardThreadsProvider,
  ThreadCountsProvider,
} from '@/components/plan/threads/CardThreadsContext';
import { useCardThreadsValue } from '@/components/plan/threads/useCardThreadsValue';
import { useOptionalEditorContext } from '@/app/project/[id]/EditorContext';
import { InboxCardPanel, type InboxCardEvents } from '@/components/inbox-card/InboxCardPanel';

type EditorState = NonNullable<ReturnType<typeof useOptionalEditorContext>>;

type Props = {
  target: InboxTarget & { cardId: string };
  focus: InboxFocus;
  on: InboxItemViewEvents;
  /** The card page framed, for a row on a plan the editor doesn't have open. */
  framed: React.ReactNode;
};

export default function PlannerInboxCard({ target, focus, on, framed }: Props) {
  const ctx = useOptionalEditorContext();
  if (!ctx || ctx.projectId !== target.itemId) return <>{framed}</>;
  return <InPlaceCard ctx={ctx} cardId={target.cardId} focus={focus} on={on} />;
}

function InPlaceCard({
  ctx,
  cardId,
  focus,
  on,
}: {
  ctx: EditorState;
  cardId: string;
  focus: InboxFocus;
  on: InboxItemViewEvents;
}) {
  const cardThreadsValue = useCardThreadsValue({
    threads: ctx.cardThreads,
    projectId: ctx.projectId,
    projectName: ctx.projectName,
    ownerId: ctx.selfParticipant.id,
    self: ctx.plan.context.self,
    selfKey: ctx.voteSelfId,
    canComment: ctx.cardThreadsAccess.canComment,
    isEditor: ctx.cardThreadsAccess.isEditor,
    openCard: ctx.plan.context.openItem,
    announce: ctx.plan.context.announce,
  });
  // Another card opened from this one (a linked card, a child) swaps in, until the row moves on.
  const [opened, setOpened] = useState<{ from: string; to: string } | null>(null);
  const shown = opened?.from === cardId ? opened.to : cardId;
  const events: InboxCardEvents = {
    onReady: (id, canEdit, canComment) => {
      if (id === shown) on.onReady(canEdit ? 'edit' : canComment ? 'participate' : 'view');
    },
    onGone: (id, reason) => {
      if (id === shown) on.onGone(reason);
    },
    onActed: (id, verb) => {
      if (id === shown) on.onActed(verb);
    },
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white dark:bg-slate-900">
      <PlanProvider value={ctx.plan.context}>
        <ThreadCountsProvider value={ctx.cardThreads.store}>
          <CardThreadsProvider value={cardThreadsValue}>
            <InboxCardPanel
              cardId={shown}
              focus={shown === cardId ? focus : { kind: 'card' }}
              events={events}
              onOpenCard={(to) => setOpened({ from: cardId, to })}
            />
          </CardThreadsProvider>
        </ThreadCountsProvider>
      </PlanProvider>
    </div>
  );
}
