// The workbench page's states (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "The workbench
// page", `WorkbenchPhase`, and "The workspace frame"), as a pure transition function. The hooks run the effects
// (redeem, hello, revoke, post `ended`); this decides what each answer means. `ended`, `unbound`, `refused` and
// `failed` are terminal (WB12): a workbench reconnects by framing a fresh URL. `Noun` is the product's item
// (`design`): the item scope's name, and `<noun>Id` where the session and the address name one.

/** What the page reads of a redeemed session, whatever the product's item is. */
export type WorkbenchSessionLike = {
  session: string;
  scope: string;
  origin: string;
  expiresAt: number;
};

export type ItemIdKey<Noun extends string> = `${Noun}Id`;

/** What the address asks for: its scope, and the item scope's item. */
export type WorkbenchAddressOf<Noun extends string> = {
  scope: Noun | 'workspace';
} & Record<ItemIdKey<Noun>, string | null>;

export type WorkbenchRefusalCause = 'no-ticket' | 'ticket' | 'mismatch';
// Why a mounted page stopped editing; `refused` is never a mounted page's.
export type WorkbenchPageEndReason = 'expired' | 'revoked' | 'trashed';

export type WorkbenchPhaseOf<Session extends WorkbenchSessionLike, Noun extends string> =
  | { phase: 'reading' }
  | ({ phase: 'redeeming'; ticket: string } & WorkbenchAddressOf<Noun>)
  | { phase: 'binding'; session: Session }
  | { phase: 'mounted'; session: Session; name: string }
  | { phase: 'ended'; session: Session; name: string; reason: WorkbenchPageEndReason }
  | { phase: 'unbound'; origin: string }
  | { phase: 'refused'; cause: WorkbenchRefusalCause }
  | { phase: 'failed' };

export type WorkbenchEventOf<Session extends WorkbenchSessionLike, Noun extends string> =
  | ({ type: 'read'; ticket: string | null } & WorkbenchAddressOf<Noun>)
  | { type: 'redeemed'; session: Session }
  | { type: 'redeem-refused' }
  | { type: 'redeem-failed' }
  | { type: 'acked'; name: string }
  | { type: 'unanswered' }
  | { type: 'renewed'; session: Session }
  | { type: 'ended'; reason: WorkbenchPageEndReason };

export const INITIAL_WORKBENCH_PHASE = { phase: 'reading' } as const;

export type WorkbenchMachine<Session extends WorkbenchSessionLike, Noun extends string> = {
  /**
   * Whether a redeemed session is the one the address asked for: the address's page's scope and, in the item scope,
   * its item. Anything else is refused and the session revoked.
   */
  sessionFitsAddress: (session: Session, address: WorkbenchAddressOf<Noun>) => boolean;
  /** Whether a renewal's session may take over: the same scope and origin, and the same item in the item scope. */
  renewalFits: (next: Session, bound: Session) => boolean;
  workbenchTransition: (
    state: WorkbenchPhaseOf<Session, Noun>,
    event: WorkbenchEventOf<Session, Noun>,
  ) => WorkbenchPhaseOf<Session, Noun>;
};

export function createWorkbenchMachine<Session extends WorkbenchSessionLike, Noun extends string>(
  noun: Noun,
): WorkbenchMachine<Session, Noun> {
  const idOf = (from: object) => (from as Record<string, unknown>)[`${noun}Id`];

  const sessionFitsAddress = (session: Session, address: WorkbenchAddressOf<Noun>): boolean => {
    if (session.scope !== address.scope) return false;
    return session.scope === 'workspace' || idOf(session) === idOf(address);
  };

  const renewalFits = (next: Session, bound: Session): boolean =>
    next.scope === bound.scope && next.origin === bound.origin && idOf(next) === idOf(bound);

  const workbenchTransition = (
    state: WorkbenchPhaseOf<Session, Noun>,
    event: WorkbenchEventOf<Session, Noun>,
  ): WorkbenchPhaseOf<Session, Noun> => {
    switch (state.phase) {
      case 'reading': {
        if (event.type !== 'read') return state;
        const { type: _read, ticket, ...address } = event;
        if (ticket === null) return { phase: 'refused', cause: 'no-ticket' };
        return { phase: 'redeeming', ticket, ...address };
      }
      case 'redeeming':
        if (event.type === 'redeem-refused') return { phase: 'refused', cause: 'ticket' };
        if (event.type === 'redeem-failed') return { phase: 'failed' };
        if (event.type !== 'redeemed') return state;
        return sessionFitsAddress(event.session, state)
          ? { phase: 'binding', session: event.session }
          : { phase: 'refused', cause: 'mismatch' };
      case 'binding':
        if (event.type === 'acked')
          return { phase: 'mounted', session: state.session, name: event.name };
        if (event.type === 'unanswered') return { phase: 'unbound', origin: state.session.origin };
        return state;
      case 'mounted':
        if (event.type === 'ended') return { ...state, phase: 'ended', reason: event.reason };
        if (event.type !== 'renewed') return state;
        return renewalFits(event.session, state.session)
          ? { ...state, session: event.session }
          : state;
      default:
        return state;
    }
  };

  return { sessionFitsAddress, renewalFits, workbenchTransition };
}

// A request refused `401 invalid_session` (blueprint step 6): before the session's expiry it was
// revoked (token revoked, unpaired, item purged); after it, it expired.
export function endReasonOfInvalidSession(
  expiresAt: number,
  now: number,
): Exclude<WorkbenchPageEndReason, 'trashed'> {
  return now < expiresAt ? 'revoked' : 'expired';
}
