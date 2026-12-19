'use client';

// The Inbox's card page (`/embed/card`, docs/specs/013-workspace/workbench-embeds.md "The card page"): the editor's
// state for one plan, drawing one card of it alone (InboxCardPanel) in place of the editor's view. The Inbox names the
// card in the address (`card=`) and then by `inbox-focus`, each naming where on the card to look; the page answers
// `card-ready`, `card-gone` and `card-acted`, and hands up the Inbox's keys as `card-keys`. Every message goes to and
// comes from the bound Inbox only (workbench-port.ts). One frame serves every row of the plan, so the card swaps in place.
import { useEffect, useEffectEvent, useState } from 'react';
import type { InboxCardFocus } from '@liveplanner/api-schema';
import { PlanProvider } from '@/components/plan/PlanContext';
import {
  CardThreadsProvider,
  ThreadCountsProvider,
} from '@/components/plan/threads/CardThreadsContext';
import { useCardThreadsValue } from '@/components/plan/threads/useCardThreadsValue';
import { useWorkbenchProjectSession } from '@/components/providers/workbench-session-context';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { InboxCardPanel, type InboxCardEvents } from './InboxCardPanel';
import { inboxCardKeyAction } from './inbox-card-keys';
import { cardOfAddress } from './card-address';

const CARD_FOCUS: InboxCardFocus = { kind: 'card' };

export function InboxCardView() {
  const ctx = useEditorContext();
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
  return (
    <main className="flex h-dvh min-h-0 flex-col overflow-hidden bg-white dark:bg-slate-900">
      <PlanProvider value={ctx.plan.context}>
        <ThreadCountsProvider value={ctx.cardThreads.store}>
          <CardThreadsProvider value={cardThreadsValue}>
            <InboxCardFrame />
          </CardThreadsProvider>
        </ThreadCountsProvider>
      </PlanProvider>
    </main>
  );
}

function InboxCardFrame() {
  const port = useWorkbenchProjectSession()?.port ?? null;
  const [shown, setShown] = useState<{ cardId: string | null; focus: InboxCardFocus }>(() => ({
    cardId: cardOfAddress(window.location.search),
    focus: CARD_FOCUS,
  }));

  // The Inbox names the card and where to look; a card of another plan is never this frame's (its own frame shows it).
  useEffect(() => {
    if (!port) return;
    return port.subscribe((message) => {
      // R pressed in the Inbox's list: the caret goes to the card's reply box, as R inside the card does.
      if (message.type === 'liveplanner:inbox-reply') focusReplyBox();
      if (message.type !== 'liveplanner:inbox-focus') return;
      setShown({ cardId: message.cardId, focus: message.focus });
    });
  }, [port]);

  // The Inbox's keys, handed up while no field has the keyboard; R, the card's reply box.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target instanceof Element ? e.target : null;
    const inMenu = !!document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]');
    const action = inboxCardKeyAction(e, target, inMenu);
    if (!action) return;
    if (action.kind === 'blur') {
      if (target instanceof HTMLElement) target.blur();
      return;
    }
    e.preventDefault();
    if (action.kind === 'reply') {
      focusReplyBox();
      return;
    }
    port?.send({ type: 'liveplanner:card-keys', v: 1, key: action.key });
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const events: InboxCardEvents = {
    onReady: (cardId, canEdit, canComment) => {
      port?.send({
        type: 'liveplanner:card-ready',
        v: 1,
        cardId,
        role: canEdit ? 'edit' : canComment ? 'participate' : 'view',
      });
    },
    onGone: (cardId, reason) => {
      port?.send({ type: 'liveplanner:card-gone', v: 1, cardId, reason });
    },
    onActed: (cardId, verb) => port?.send({ type: 'liveplanner:card-acted', v: 1, cardId, verb }),
  };

  if (!shown.cardId) return null;
  return (
    <InboxCardPanel
      cardId={shown.cardId}
      focus={shown.focus}
      events={events}
      onOpenCard={(cardId) => setShown({ cardId, focus: CARD_FOCUS })}
    />
  );
}

/** The caret in the card's reply box: the composer, else the ringed thread's own box. */
function focusReplyBox(): void {
  const box =
    document.querySelector<HTMLElement>('[data-card-composer] textarea') ??
    document.querySelector<HTMLElement>('[data-inbox-focus="thread"] textarea');
  box?.focus();
}
