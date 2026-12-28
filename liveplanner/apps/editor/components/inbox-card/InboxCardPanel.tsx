'use client';

// The card an Inbox row is about, drawn whole in the Inbox (liveworkspace/docs/specs/004-index/inbox-reading.md "A Plan
// card's row: the whole card, in place"; docs/specs/026-plan/items.md "The card in the Inbox"): the same panel a board
// opens, in its type's own layout, with its comment box, set in the Inbox's reading pane. Opened where the row points
// (inbox-focus.tsx): a thread's tab with the thread ringed and the reply aimed at it, an assigned or due field's tab
// with the field ringed, or the status track with the move marked. Everything in it writes the real card, as far as
// the person's level allows: a Viewer reads, under a View Only line. Drawn by the card page (InboxCardView) and by
// liveplanner's own Inbox, in-process, for the plan its editor has open.
import { useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { TRASH_STATUS, threadFieldOn, typeIn, type Item } from '@liveplanner/items';
import type { CardActedVerb, CardGoneReason, InboxCardFocus } from '@liveplanner/api-schema';
import { lucideGlyph } from '@liveplanner/ui';
import { lucideEye } from '@liveworkspace/icons/lucide';
import { ItemPanelEmbedded } from '@/components/plan/ItemPanel';
import { itemPanelProps, useItemPanelReads } from '@/components/plan/item-panel-wiring';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { usePlan, type PlanContextValue } from '@/components/plan/PlanContext';
import {
  CardThreadsProvider,
  useCardThreadsContext,
} from '@/components/plan/threads/CardThreadsContext';
import { InboxFocusProvider, focusField } from '@/components/plan/inbox-focus';
import type { ReplyTo } from '@/components/plan/card-layouts/CardComposer';
import { InboxCardGone, InboxCardLoading } from './inbox-card-states';

const EyeGlyph = lucideGlyph(lucideEye, 13);
const NO_TRAIL: readonly string[] = [];
const noClose = () => {};

export type InboxCardEvents = {
  // The card is drawn: the person's say on it (edit, participate or view).
  onReady?: (cardId: string, canEdit: boolean, canComment: boolean) => void;
  // It isn't there to draw (deleted, or gone from this plan).
  onGone?: (cardId: string, reason: CardGoneReason) => void;
  // The person did something to it here: the Inbox may settle the row.
  onActed?: (cardId: string, verb: CardActedVerb) => void;
};

// Where the card opens, for a focus: the field whose tab is shown first, and the thread a reply goes to.
function openingOf(
  item: Item,
  focus: InboxCardFocus,
  threadOf: (id: string) => { title: string; field?: string } | undefined,
  types: Parameters<typeof typeIn>[0],
): { openOn: string | undefined; replyTo: ReplyTo } {
  const type = typeIn(types, item.type);
  const thread = focus.kind === 'thread' ? threadOf(focus.threadId) : undefined;
  const openOn = focusField(focus, () =>
    thread ? (threadFieldOn(thread, type) ?? undefined) : undefined,
  );
  const replyTo: ReplyTo =
    focus.kind === 'thread' && thread
      ? { threadId: focus.threadId, title: thread.title || 'Thread' }
      : null;
  return { openOn, replyTo };
}

type InboxCardPanelProps = {
  cardId: string;
  focus: InboxCardFocus;
  events: InboxCardEvents;
  // Another card of the plan opened from this one (a linked card, a child): the Inbox's card swaps to it.
  onOpenCard: (cardId: string) => void;
};

export function InboxCardPanel(props: InboxCardPanelProps) {
  const plan = usePlan();
  return plan ? <InboxCardBody plan={plan} {...props} /> : <InboxCardLoading />;
}

function InboxCardBody({
  plan,
  cardId,
  focus,
  events,
  onOpenCard,
}: InboxCardPanelProps & { plan: PlanContextValue }) {
  const threadsCtx = useCardThreadsContext();
  const item = plan.items.get(cardId);
  const gone: CardGoneReason | null =
    plan.status !== 'ready'
      ? null
      : !item || item.fields['status'] === TRASH_STATUS
        ? 'deleted'
        : null;
  const loading = !item && plan.status !== 'ready';
  // Whether the card is here to draw: what the effects below wait on, never the card's every edit.
  const present = item !== undefined;

  const canComment = !!threadsCtx?.canComment;
  const said = useRef<string | null>(null);
  const tell = useEffectEvent(() => {
    const key = `${cardId}:${gone ?? (item ? 'ready' : 'loading')}:${plan.canEditCards}:${canComment}`;
    if (said.current === key) return;
    if (gone) {
      said.current = key;
      events.onGone?.(cardId, gone);
    } else if (item) {
      said.current = key;
      events.onReady?.(cardId, plan.canEditCards, canComment);
    }
  });
  useEffect(() => tell(), [cardId, gone, present, plan.canEditCards, canComment]);

  // A thread the row is about: opened in its list (CardThreads expands and scrolls to it), even when resolved.
  const threadId = focus.kind === 'thread' ? focus.threadId : null;
  const focusThread = useEffectEvent((id: string) => threadsCtx?.threads.focus(id));
  useEffect(() => {
    if (threadId && present) focusThread(threadId);
  }, [threadId, present]);

  // What the person does here: a reply or a resolve on the row's thread, told once it has landed, and any edit of the
  // card (below). Read from their own write, never from the thread changing, which a teammate's reply does too.
  const eventsRef = useLatest(events);
  const ownThreads = useMemo(() => {
    if (!threadsCtx || !threadId) return threadsCtx;
    const { threads } = threadsCtx;
    const act: typeof threads.act = async (action) => {
      const answer = await threads.act(action);
      if (answer && 'threadId' in action && action.threadId === threadId) {
        const verb: CardActedVerb | null =
          action.kind === 'reply'
            ? 'reply'
            : action.kind === 'resolve' && action.resolved
              ? 'resolve'
              : null;
        if (verb) eventsRef.current.onActed?.(cardId, verb);
      }
      return answer;
    };
    return { ...threadsCtx, threads: { ...threads, act } };
  }, [threadsCtx, threadId, cardId, eventsRef]);

  // The marked part brought into view once the card is drawn.
  const root = useRef<HTMLDivElement>(null);
  const focusKey = JSON.stringify(focus);
  useEffect(() => {
    if (!present) return;
    const frame = requestAnimationFrame(() =>
      root.current
        ?.querySelector('[data-inbox-focus]')
        ?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }),
    );
    return () => cancelAnimationFrame(frame);
  }, [focusKey, present]);

  const reads = useItemPanelReads(plan, cardId, NO_TRAIL);

  // A thread row opens the card once the plan's threads have come, so the panel's first draw already has the thread to
  // open on and reply to (the panel takes both when it opens, and a thread that came after would be missed).
  const awaitingThread = focus.kind === 'thread' && threadsCtx?.threads.status === 'loading';
  if (loading || awaitingThread) return <InboxCardLoading />;
  if (gone || !item) return <InboxCardGone reason={gone ?? 'deleted'} />;

  const { openOn, replyTo } = openingOf(
    item,
    focus,
    (id) => threadsCtx?.threads.threads.get(id),
    plan.types,
  );
  const panel = itemPanelProps(plan, item, reads, noClose);
  return (
    <div ref={root} data-inbox-card={item.id} className="flex min-h-0 flex-1 flex-col">
      {plan.canEditCards ? null : <ViewOnlyLine canComment={canComment} />}
      <CardThreadsProvider value={ownThreads}>
        <InboxFocusProvider focus={focus}>
          <ItemPanelEmbedded
            // A new row on the same card opens it afresh where that row points.
            key={`${item.id}|${focusKey}`}
            {...panel}
            onSave={(field, value) => {
              events.onActed?.(cardId, 'edit');
              return panel.onSave(field, value);
            }}
            onPatch={(patch) => {
              events.onActed?.(cardId, 'edit');
              panel.onPatch?.(patch);
            }}
            onOpenItem={(id) => onOpenCard(id)}
            // A type's editor and a field's offer open dialogs of the full editor, which the Inbox doesn't have.
            onEditType={undefined}
            onOfferField={undefined}
            ownLayout
            composer
            openOn={openOn}
            replyTo={replyTo}
          />
        </InboxFocusProvider>
      </CardThreadsProvider>
    </div>
  );
}

function ViewOnlyLine({ canComment }: { canComment: boolean }) {
  return (
    <p
      data-view-only=""
      className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-[12px] text-slate-600 sm:px-6 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300"
    >
      <EyeGlyph aria-hidden />
      <span>
        <span className="font-semibold text-slate-800 dark:text-slate-100">View Only.</span>{' '}
        {canComment
          ? 'You can reply to its threads but not change the card.'
          : 'You can read this card but not change it.'}
      </span>
    </p>
  );
}
