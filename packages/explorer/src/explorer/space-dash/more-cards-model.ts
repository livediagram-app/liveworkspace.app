// What the seven dashboard widgets added on 2026-12-13 list (liveworkspace/docs/specs/004-index/one-explorer.md "One
// set of widgets"): Waiting on Me, Due Soon, Form Responses and Automations from the Explorer's one Inbox read, each
// narrowed to the space it is drawn in (`all`: Home, every space). Each pass is linear in the Inbox's rows.

import type {
  InboxAccessRequest,
  InboxAction,
  InboxAutomationNotice,
  InboxCallInvite,
  InboxForm,
  InboxSuggestion,
  InboxThread,
  ItemApp,
} from '@liveworkspace/index-client';
import { dueDayOf } from '@liveworkspace/index-client/action-due';
import type { App } from '@liveworkspace/index-client';
import { myCards, type MyCard } from '../home/my-cards';

/** Where a widget is drawn: one space (a team's id, or null for My Work), or every space (Home). */
export type DashSpace = { all: true } | { all: false; team: string | null };

/** Whether a row on an item in `teamId`'s library (null: a person's own) belongs on `space`'s Dashboard. */
export function inSpace(space: DashSpace, teamId: string | null | undefined): boolean {
  return space.all || (teamId ?? null) === space.team;
}

/** One row of Waiting on Me: a comment that mentions the reader or an agent's question, an open action on them, a
 *  suggested edit or an access request, the newest first. */
export type WaitingRow =
  | { kind: 'thread'; at: number; row: InboxThread }
  | { kind: 'action'; at: number; row: InboxAction }
  | { kind: 'suggestion'; at: number; row: InboxSuggestion }
  | { kind: 'access'; at: number; row: InboxAccessRequest };

export function waitingRows(
  inbox: {
    threads?: readonly InboxThread[];
    actions?: readonly InboxAction[];
    suggestions?: readonly InboxSuggestion[];
    accessRequests?: readonly InboxAccessRequest[];
  } | null,
  viewerId: string | null,
  space: DashSpace,
  inScope: (app: ItemApp) => boolean,
): WaitingRow[] {
  if (!inbox) return [];
  const rows: WaitingRow[] = [];
  const here = (r: { app: ItemApp; itemTeamId: string | null }) =>
    inScope(r.app) && inSpace(space, r.itemTeamId);
  for (const t of inbox.threads ?? [])
    if (!t.resolved && (t.mentionsYou || t.asks) && here(t))
      rows.push({ kind: 'thread', at: t.latestAt, row: t });
  // Open actions on the reader that are not a card's (a card is Due Soon's and My Cards').
  for (const a of inbox.actions ?? [])
    if (!a.card && a.status === 'open' && a.assigneeId === viewerId && here(a))
      rows.push({ kind: 'action', at: a.updatedAt, row: a });
  for (const s of inbox.suggestions ?? [])
    if (here(s)) rows.push({ kind: 'suggestion', at: s.createdAt, row: s });
  for (const r of inbox.accessRequests ?? [])
    if (here(r)) rows.push({ kind: 'access', at: r.askedAt, row: r });
  return rows.sort((x, y) => y.at - x.at);
}

/** Due Soon's window: what falls due within this many days, and anything already past. */
export const DUE_SOON_DAYS = 7;

/** The reader's open cards due within DUE_SOON_DAYS of `now` or already past, soonest first, in `space`. */
export function dueSoon(
  actions: readonly InboxAction[] | null | undefined,
  viewerId: string | null,
  space: DashSpace,
  inScope: (app: App) => boolean,
  now: number,
): MyCard[] {
  const until = new Date(now);
  until.setHours(0, 0, 0, 0);
  until.setDate(until.getDate() + DUE_SOON_DAYS + 1);
  return myCards(actions, viewerId).filter((c) => {
    const day = dueDayOf(c.card.due);
    return (
      day !== null &&
      day.getTime() < until.getTime() &&
      inScope(c.app) &&
      inSpace(space, c.itemTeamId)
    );
  });
}

/** Forms with responses the reader hasn't seen, newest first, in `space`. */
export const formRows = (
  forms: readonly InboxForm[] | null | undefined,
  space: DashSpace,
  inScope: (app: App) => boolean,
): InboxForm[] =>
  (forms ?? [])
    .filter((f) => f.unseen > 0 && inScope(f.app) && inSpace(space, f.itemTeamId))
    .sort((x, y) => y.latestAt - x.latestAt);

/** A rule's notices to the reader, newest first, in `space` (one with no team said, from an older index, on Home
 *  only). */
export const noticeRows = (
  notices: readonly InboxAutomationNotice[] | null | undefined,
  space: DashSpace,
  inScope: (app: App) => boolean,
): InboxAutomationNotice[] =>
  (notices ?? []).filter(
    (n) =>
      inScope(n.app) && (space.all || (n.itemTeamId !== undefined && inSpace(space, n.itemTeamId))),
  );

/** Invites to calls in `space`, the live first, then the newest. */
export const inviteRows = (
  calls: readonly InboxCallInvite[] | null | undefined,
  space: DashSpace,
  inScope: (app: App) => boolean,
): InboxCallInvite[] =>
  (calls ?? [])
    .filter((c) => inScope(c.app) && inSpace(space, c.itemTeamId))
    .sort((x, y) => Number(y.live) - Number(x.live) || y.at - x.at);
