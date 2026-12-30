// Workbench calls (each product's docs/specs/013-workspace/workbench-embeds.md, blueprint "Routes"). liveworkspace
// serves them (liveworkspace/docs/specs/011-workbench/workbench.md); an app's api forwards /api/workbench there.
// Redemption is credential-free (the ticket is the bearer); the page's own end presents the session it ends; the
// pairings list and unpair are the signed-in person's, through apiHeaders like every account route. Pairing requests
// are answered on liveworkspace.app's own page, never here.

export type InvalidTicketReason = 'expired' | 'used' | 'unknown';

// How a redemption ended: a session, a refusal the page shows as such (the ticket was used, expired
// or unknown, or its item is gone), or a failure it shows as a load error.
export type WorkbenchRedeemOutcomeOf<Session> =
  | { kind: 'opened'; session: Session }
  | { kind: 'refused'; status: number; reason: InvalidTicketReason | null }
  | { kind: 'failed'; status: number };

const REFUSED_STATUSES = new Set([400, 401, 404, 410]);

async function invalidTicketReason(res: Response): Promise<InvalidTicketReason | null> {
  try {
    const body = (await res.json()) as { reason?: unknown };
    const r = body.reason;
    return r === 'expired' || r === 'used' || r === 'unknown' ? r : null;
  } catch {
    return null;
  }
}

export function createWorkbenchSessions<Session, Pairing>({
  apiBase,
  apiFetch,
  apiHeaders,
  apiDelete,
  expectOk,
}: {
  apiBase: string;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  apiHeaders: (ownerId: string) => Promise<HeadersInit>;
  apiDelete: (
    url: string,
    ownerId: string,
    opts: { action: string; allow404: boolean },
  ) => Promise<unknown>;
  expectOk: <T>(res: Response, action: string) => Promise<T>;
}) {
  async function apiRedeemWorkbenchTicket(
    ticket: string,
  ): Promise<WorkbenchRedeemOutcomeOf<Session>> {
    let res: Response;
    try {
      res = await apiFetch(`${apiBase}/workbench/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket }),
      });
    } catch {
      return { kind: 'failed', status: 0 };
    }
    if (res.status === 201) return { kind: 'opened', session: (await res.json()) as Session };
    if (REFUSED_STATUSES.has(res.status)) {
      const reason = res.status === 401 ? await invalidTicketReason(res) : null;
      return { kind: 'refused', status: res.status, reason };
    }
    return { kind: 'failed', status: res.status };
  }

  // Best-effort: the session also ends by expiry. Never throws, so a page refusing a session can always
  // call it on the way out.
  async function apiEndWorkbenchSession(secret: string): Promise<void> {
    try {
      const res = await apiFetch(`${apiBase}/workbench/sessions/current`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${secret}` },
      });
      if (!res.ok) console.warn('[workbench] session-end-refused', { status: res.status });
    } catch {
      // apiFetch reported the network failure; the session expires on its own.
    }
  }

  async function apiListWorkbenchPairings(ownerId: string): Promise<Pairing[]> {
    const res = await apiFetch(`${apiBase}/workbench/pairings`, {
      headers: await apiHeaders(ownerId),
    });
    const { pairings } = await expectOk<{ pairings: Pairing[] }>(res, 'list workbench pairings');
    return pairings;
  }

  async function apiUnpairWorkbench(ownerId: string, pairingId: string): Promise<void> {
    await apiDelete(`${apiBase}/workbench/pairings/${pairingId}`, ownerId, {
      action: 'unpair workbench',
      allow404: false,
    });
  }

  return {
    apiRedeemWorkbenchTicket,
    apiEndWorkbenchSession,
    apiListWorkbenchPairings,
    apiUnpairWorkbench,
  };
}
