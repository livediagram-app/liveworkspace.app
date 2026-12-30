'use client';

// The workbench page's handshake (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "The
// workbench page", steps 1 to 3): read the ticket and clear the fragment, redeem it, check the item, then
// bind to the workbench: `hello` to the session's origin and nothing else until a valid `hello-ack`
// from the parent at that origin within the handshake's time (I8). Every failure after a session
// exists revokes it. Runs once per page load, whatever React does with effects.
import { useEffect, useReducer, useRef, useState, type Dispatch } from 'react';
import { debugLog } from '../../lib/debug-log';
import {
  INITIAL_WORKBENCH_PHASE,
  type WorkbenchAddressOf,
  type WorkbenchEventOf,
  type WorkbenchMachine,
  type WorkbenchPhaseOf,
  type WorkbenchSessionLike,
} from '../../lib/embed/workbench-machine';
import type { WorkbenchPortOf } from '../../lib/embed/workbench-port';
import type { WorkbenchRedeemOutcomeOf } from '../../lib/embed/workbench-sessions';

type Message = { type: string };

// The origin's host only (WB37): no scheme, no port.
const originHostOf = (origin: string): string => new URL(origin).hostname;

export function createWorkbenchHandshake<
  Session extends WorkbenchSessionLike,
  Noun extends string,
  ToPage extends Message,
  ToWorkbench extends Message,
>({
  messagePrefix,
  handshakeMs,
  machine: { sessionFitsAddress, workbenchTransition },
  takeTicketFromAddress,
  createWorkbenchPort,
  redeemTicket,
  endSession,
}: {
  /** The product's name before every message type (`<prefix>:hello`). */
  messagePrefix: string;
  handshakeMs: number;
  machine: Pick<WorkbenchMachine<Session, Noun>, 'sessionFitsAddress' | 'workbenchTransition'>;
  takeTicketFromAddress: (
    location: Location,
    history: History,
  ) => { ticket: string | null } & WorkbenchAddressOf<Noun>;
  createWorkbenchPort: (origin: string, win: Window) => WorkbenchPortOf<ToPage, ToWorkbench>;
  redeemTicket: (ticket: string) => Promise<WorkbenchRedeemOutcomeOf<Session>>;
  endSession: (secret: string) => Promise<void>;
}) {
  type Port = WorkbenchPortOf<ToPage, ToWorkbench>;
  type Phase = WorkbenchPhaseOf<Session, Noun>;
  type Event = WorkbenchEventOf<Session, Noun>;

  function waitForAck(port: Port): Promise<{ name: string } | null> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        unsubscribe();
        resolve(null);
      }, handshakeMs);
      const unsubscribe = port.subscribe((message) => {
        if (message.type !== `${messagePrefix}:hello-ack`) return;
        clearTimeout(timer);
        unsubscribe();
        resolve(message as unknown as { name: string });
      });
    });
  }

  // Resolves the bound port, or null when the page ends refused, failed or unbound.
  async function runWorkbenchHandshake(
    win: Window,
    dispatch: (event: Event) => void,
  ): Promise<Port | null> {
    const taken = takeTicketFromAddress(win.location, win.history);
    const { ticket } = taken;
    dispatch({ type: 'read', ...taken });
    if (ticket === null) {
      console.warn('[workbench] redeem-failed', { status: null, reason: 'no-ticket' });
      return null;
    }

    const outcome = await redeemTicket(ticket);
    if (outcome.kind === 'failed') {
      console.warn('[workbench] redeem-failed', { status: outcome.status });
      dispatch({ type: 'redeem-failed' });
      return null;
    }
    if (outcome.kind === 'refused') {
      console.warn('[workbench] redeem-failed', { status: outcome.status, reason: outcome.reason });
      dispatch({ type: 'redeem-refused' });
      return null;
    }
    const { session } = outcome;
    dispatch({ type: 'redeemed', session });
    if (!sessionFitsAddress(session, taken)) {
      console.warn('[workbench] redeem-failed', { status: 201, reason: 'mismatch' });
      void endSession(session.session);
      win.parent.postMessage(
        { type: `${messagePrefix}:ended`, v: 1, reason: 'refused' },
        session.origin,
      );
      return null;
    }

    if (win.parent === win) {
      console.warn('[workbench] handshake-failed', { framed: false });
      void endSession(session.session);
      dispatch({ type: 'unanswered' });
      return null;
    }
    const port = createWorkbenchPort(session.origin, win);
    const acked = waitForAck(port);
    port.send({ type: `${messagePrefix}:hello`, v: 1 } as unknown as ToWorkbench);
    const ack = await acked;
    if (ack === null) {
      console.warn('[workbench] handshake-failed', { framed: true });
      port.close();
      void endSession(session.session);
      dispatch({ type: 'unanswered' });
      return null;
    }
    debugLog('[workbench] handshake-ok', { originHost: originHostOf(session.origin) });
    dispatch({ type: 'acked', name: ack.name });
    return port;
  }

  function useWorkbenchHandshake(win?: Window): {
    phase: Phase;
    port: Port | null;
    dispatch: Dispatch<Event>;
  } {
    const [phase, dispatch] = useReducer(workbenchTransition, INITIAL_WORKBENCH_PHASE as Phase);
    const [port, setPort] = useState<Port | null>(null);
    // A ticket is single use: the handshake must never run twice, whatever React does with effects.
    const started = useRef(false);
    useEffect(() => {
      if (started.current) return;
      started.current = true;
      void runWorkbenchHandshake(win ?? window, dispatch).then(setPort);
    }, [win]);
    return { phase, port, dispatch };
  }

  return { runWorkbenchHandshake, useWorkbenchHandshake };
}
