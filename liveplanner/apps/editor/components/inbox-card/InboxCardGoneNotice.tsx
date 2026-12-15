'use client';

// The card page's plan can't be opened (deleted, or the person's access to it ended): the Inbox hears `card-gone` for
// the card the address names, once, and draws its own state around the row (workbench-embeds.md "The card page").
import { useEffect, type ReactNode } from 'react';
import type { CardGoneReason } from '@liveplanner/api-schema';
import { useWorkbenchProjectSession } from '@/components/providers/workbench-session-context';
import { cardOfAddress } from './card-address';

export function InboxCardGoneNotice({
  reason,
  children,
}: {
  reason: CardGoneReason;
  children: ReactNode;
}) {
  const port = useWorkbenchProjectSession()?.port ?? null;
  useEffect(() => {
    const cardId = cardOfAddress(window.location.search);
    if (!port || !cardId) return;
    console.info('[inbox-card] gone', { reason });
    port.send({ type: 'liveplanner:card-gone', v: 1, cardId, reason });
  }, [port, reason]);
  return <main className="flex h-dvh bg-white dark:bg-slate-900">{children}</main>;
}
