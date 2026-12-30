'use client';

// Renewal (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench page" step 5, WB14,
// WB38): the lead before the session expires the page posts `renew`, then again every retry until a ticket lands or
// the session expires. Any `ticket` while mounted is redeemed: one for the bound item and origin swaps the session
// and ends the old one; anything else is logged and the asking goes on. Unrenewed, the session ends `expired` at its
// expiry.
import { useEffect, useEffectEvent, type Dispatch } from 'react';
import { debugLog } from '../../lib/debug-log';
import type {
  WorkbenchEventOf,
  WorkbenchMachine,
  WorkbenchPhaseOf,
  WorkbenchSessionLike,
} from '../../lib/embed/workbench-machine';
import type { WorkbenchPortOf } from '../../lib/embed/workbench-port';
import type { WorkbenchRedeemOutcomeOf } from '../../lib/embed/workbench-sessions';

type Message = { type: string };

export function createWorkbenchRenewal<
  Session extends WorkbenchSessionLike,
  Noun extends string,
  ToPage extends Message,
  ToWorkbench extends Message,
>({
  messagePrefix,
  leadMs,
  retryMs,
  renewalFits,
  redeemTicket,
  endSession,
}: {
  /** The product's name before every message type (`<prefix>:renew`). */
  messagePrefix: string;
  leadMs: number;
  retryMs: number;
  renewalFits: WorkbenchMachine<Session, Noun>['renewalFits'];
  redeemTicket: (ticket: string) => Promise<WorkbenchRedeemOutcomeOf<Session>>;
  endSession: (secret: string) => Promise<void>;
}) {
  type Event = WorkbenchEventOf<Session, Noun>;

  async function renewWith(
    ticket: string,
    current: () => Session | null,
    dispatch: Dispatch<Event>,
  ): Promise<void> {
    const outcome = await redeemTicket(ticket);
    if (outcome.kind === 'failed') {
      console.warn('[workbench] renew-failed', { reason: 'unreachable' });
      return;
    }
    if (outcome.kind === 'refused') {
      console.warn('[workbench] renew-failed', { reason: outcome.reason ?? 'refused' });
      return;
    }
    const next = outcome.session;
    const bound = current();
    if (!bound || !renewalFits(next, bound)) {
      console.warn('[workbench] renew-failed', { reason: 'mismatch' });
      void endSession(next.session);
      return;
    }
    dispatch({ type: 'renewed', session: next });
    void endSession(bound.session);
    debugLog('[workbench] renewed');
  }

  return function useWorkbenchRenewal({
    phase,
    port,
    dispatch,
  }: {
    phase: WorkbenchPhaseOf<Session, Noun>;
    port: WorkbenchPortOf<ToPage, ToWorkbench> | null;
    dispatch: Dispatch<Event>;
  }): void {
    const session = phase.phase === 'mounted' ? phase.session : null;
    const secret = session?.session ?? null;
    const expiresAt = session?.expiresAt ?? null;
    // Read when a redemption lands, so a renewal is checked against the session bound by then.
    const currentSession = useEffectEvent(() => session);

    useEffect(() => {
      if (!port || secret === null || expiresAt === null) return;
      const ask = () =>
        port.send({ type: `${messagePrefix}:renew`, v: 1 } as unknown as ToWorkbench);
      let retry: ReturnType<typeof setInterval> | undefined;
      const lead = setTimeout(
        () => {
          ask();
          retry = setInterval(ask, retryMs);
        },
        Math.max(0, expiresAt - leadMs - Date.now()),
      );
      const expiry = setTimeout(
        () => dispatch({ type: 'ended', reason: 'expired' }),
        Math.max(0, expiresAt - Date.now()),
      );
      return () => {
        clearTimeout(lead);
        clearTimeout(expiry);
        clearInterval(retry);
      };
    }, [port, secret, expiresAt, dispatch]);

    const mounted = session !== null;
    useEffect(() => {
      if (!port || !mounted) return;
      return port.subscribe((message) => {
        if (message.type !== `${messagePrefix}:ticket`) return;
        void renewWith((message as unknown as { ticket: string }).ticket, currentSession, dispatch);
      });
    }, [port, mounted, dispatch]);
  };
}
