'use client';

// The Inbox's mark on a card (liveworkspace/docs/specs/004-index/inbox-reading.md "Where it opens, and what it marks";
// docs/specs/026-plan/items.md "The card in the Inbox"): the part of the card an Inbox row is about, handed down by the
// card's Inbox host (inbox-card/InboxCardPanel) and drawn by the part that holds it, as an amber ring and a tag, so each
// layout puts the mark where it keeps that part. Absent everywhere but the Inbox: no part draws a mark.
import { createContext, use, type ReactNode } from 'react';
import type { InboxCardFocus } from '@liveplanner/api-schema';
import { lucideGlyph } from '@liveplanner/ui';
import { lucideBell } from '@liveworkspace/icons/lucide';

const BellGlyph = lucideGlyph(lucideBell, 12);

/** The Due field, which a `due` focus names. */
export const DUE_FIELD = 'due';

export const InboxFocusContext = createContext<InboxCardFocus | null>(null);

export function InboxFocusProvider({
  focus,
  children,
}: {
  focus: InboxCardFocus | null;
  children?: ReactNode;
}) {
  return <InboxFocusContext.Provider value={focus}>{children}</InboxFocusContext.Provider>;
}

export function useInboxFocus(): InboxCardFocus | null {
  return use(InboxFocusContext);
}

/** Whether the focus is on this field: a `field` focus naming it, or a `due` focus on the Due field. */
export function focusesField(focus: InboxCardFocus | null, field: string | undefined): boolean {
  if (!focus || !field) return false;
  if (focus.kind === 'field') return focus.field === field;
  return focus.kind === 'due' && field === DUE_FIELD;
}

/** The field a focus opens the card on (the tab holding it is shown first), or undefined. */
export function focusField(
  focus: InboxCardFocus | null,
  threadField: (threadId: string) => string | undefined,
): string | undefined {
  if (!focus) return undefined;
  if (focus.kind === 'field') return focus.field;
  if (focus.kind === 'due') return DUE_FIELD;
  if (focus.kind === 'thread') return threadField(focus.threadId);
  return undefined;
}

/** The ring around the part the Inbox points at: amber, never the brand's, so it reads as the Inbox's own mark. */
export const INBOX_RING =
  'ring-2 ring-amber-400 bg-amber-50/70 dark:bg-amber-400/10 dark:ring-amber-400';

/** The tag beside a marked part ("From your Inbox", "Assigned to you"): an amber pill with the Inbox's bell. */
export function InboxTag({ children }: { children: ReactNode }) {
  return (
    <span
      data-inbox-tag=""
      className="inline-flex min-w-0 max-w-full shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold leading-4 text-amber-800 ring-1 ring-inset ring-amber-600 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400"
    >
      <BellGlyph aria-hidden />
      <span className="text-optical-line min-w-0">{children}</span>
    </span>
  );
}

/** What a field's tag says for the focus on it. */
export function fieldTagOf(focus: InboxCardFocus): string {
  return focus.kind === 'due' ? 'Due' : 'Assigned to you';
}
