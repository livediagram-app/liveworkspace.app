// POST /api/<items>/<id>/notify-action: email a teammate about an action just assigned to them on this item (each
// product's docs/specs/012-collaboration/assigned-actions.md "The email"). Answered inside the item's Durable Object,
// which keeps the email's once-only claim. The assignment itself is already in the item (the tab save); this only
// says so.
//
//   body: { teamId, assigneeUserId? | assigneeMemberId?, actionName, description?, email?, tabId?, elementId? }
//
// `email: false` (the dialog's Email box unticked) sends no email; the phone notification goes either way, to an
// assignee with an account who can open the item, linking `tabId` and `elementId` when given
// (docs/specs/014-identity/phone-notifications.md).
//
// The server establishes every fact that matters itself. The caller is a signed-in person (never an API token) who
// can open the item (its grant) and has joined `teamId` (their token's teams). The assignee is one of that team's
// joined or invited people (accounts), and never the caller. The item's name, the assigner's name and the assignee's
// address come from server state, never the body. Whether the assignee can open the item decides whether the email
// names it. 404, never 403, for anyone or anything the caller cannot name, so the route cannot probe who exists.
// Answered 202 at once; the email goes in the background.
//
// Each api's `routes/notify-action-route.ts` binds this once.

import { teamTargets, type TeamPerson } from '@liveworkspace/auth-client';
import type { ItemRouteContext } from './access';

// Body caps: generous against any real action, tight against abuse.
export const ACTION_NAME_MAX = 200;
export const ACTION_DESCRIPTION_MAX = 2000;
const ID_MAX = 200;

const optionalId = (value: unknown): string | null | false =>
  value === undefined || value === null || value === ''
    ? null
    : typeof value === 'string' && value.length <= ID_MAX
      ? value
      : false;

type ActionItem = { id: string; ownerId: string; teamId: string | null; name: string };

/** An assignment, as the email about it is told. */
export type AssignedAction<X, More> = More & {
  assignee: TeamPerson;
  assignerUserId: string;
  assignerName: string | null;
  item: X;
  /** Whether the assignee can open the item, which decides whether the email names it. */
  assigneeCanOpen: boolean;
  actionName: string;
  description: string | null;
};

/** The same, as it is shown on a phone. */
export type PushedAction<X> = {
  item: X;
  assignerId: string;
  assignerName: string | null;
  assigneeUserId: string;
  /** What the notification opens: the element, or null for the item. */
  target: { tabId: string; elementId: string } | null;
  /** What later news of the same thing replaces. */
  about: string;
};

/** Who is told of an assignment, and how. */
export type ActionNoticeBindings<Env, X extends ActionItem, More extends object> = {
  teamPeople: (env: Env, teamId: string) => Promise<TeamPerson[] | null>;
  /** Whether this person may read the item now (@liveworkspace/index-app item-readers.ts): a team item's maker only
   *  while they are one of its team's joined people. */
  mayRead: (env: Env, item: X, personId: string) => Promise<boolean>;
  getParticipant: (env: Env, personId: string) => Promise<{ name?: string | null } | null>;
  push: (env: Env, action: PushedAction<X>) => Promise<unknown>;
  email: (env: Env, action: AssignedAction<X, More>) => Promise<unknown>;
};

/** An assignment to tell of. `assignerId` is proven by the caller, never read from a body. */
export type ActionNotice<X, More> = {
  item: X;
  assignerId: string;
  /** Who signs it when the assigner has no profile name (their verified address). */
  assignerFallbackName: string | null;
  teamId: string;
  assigneeUserId: string | null;
  assigneeMemberId: string | null;
  actionName: string;
  description: string | null;
  more: More;
  target: PushedAction<X>['target'];
  about: string;
  /** False: the phone notification alone. */
  emails: boolean;
};

/** Readies what tells an assignee, once the team as accounts holds it now has both people. Answers what sends it, or null
 *  when it has not: nobody is told. */
export function createActionNotices<Env, X extends ActionItem, More extends object>(
  b: ActionNoticeBindings<Env, X, More>,
) {
  /** Can the assignee open the item (assigned-actions.md §4)? It is in the assigning team's library (an invited person
   *  gets in on accepting), they own it, they have joined its own team, or they opened it through a share link before
   *  (the index, asked for them with no team). */
  const assigneeCanOpen = async (env: Env, item: X, teamId: string, assignee: TeamPerson) =>
    item.teamId === teamId ||
    (assignee.userId ? await b.mayRead(env, item, assignee.userId) : false);

  return async function tellAssigned(
    env: Env,
    notice: ActionNotice<X, More>,
  ): Promise<{ send: () => Promise<unknown>[] } | null> {
    const { item, assignerId, teamId } = notice;
    const people = await b.teamPeople(env, teamId);
    // Someone removed from the team since stays out.
    if (!people?.some((p) => p.userId === assignerId && p.status === 'joined')) return null;
    const [assignee] = teamTargets(
      people,
      [{ userId: notice.assigneeUserId, memberId: notice.assigneeMemberId }],
      assignerId,
    );
    if (!assignee) return null;
    const [canOpen, assigner] = await Promise.all([
      assigneeCanOpen(env, item, teamId, assignee),
      b.getParticipant(env, assignerId),
    ]);
    const assignerName = assigner?.name ?? notice.assignerFallbackName;
    const push = (assigneeUserId: string) =>
      b.push(env, {
        item,
        assignerId,
        assignerName,
        assigneeUserId,
        target: notice.target,
        about: notice.about,
      });
    const email = () =>
      b
        .email(env, {
          ...notice.more,
          assignee,
          assignerUserId: assignerId,
          assignerName,
          item,
          assigneeCanOpen: canOpen,
          actionName: notice.actionName,
          description: notice.description,
        })
        .catch(() => {});
    return {
      send: () => [
        ...(canOpen && assignee.userId ? [push(assignee.userId)] : []),
        ...(notice.emails ? [email()] : []),
      ],
    };
  };
}

export type NotifyActionBindings<
  C extends ItemRouteContext<unknown>,
  X extends ActionItem,
  More extends object,
> = {
  responses: {
    json: (body: unknown, init?: ResponseInit) => Response;
    badRequest: (message: string) => Response;
    forbidden: () => Response;
    notFound: () => Response;
  };
  requireOwner: (ctx: C) => string | Response;
  readBody: (ctx: C) => Promise<Record<string, unknown> | Response>;
  gateRead: (ctx: C, itemId: string) => Promise<boolean>;
  gateEdit: (ctx: C, itemId: string) => Promise<boolean>;
  /** Whether an account holds this id: not a guest, not a link visitor. */
  isAccount: (personId: string) => boolean;
  /** What a tab or element id that is not one answers, and whether that is said before or after a missing assignee's or
   *  action's 400. Null for a product that links the item instead. */
  badTarget: { message: string; said: 'first' | 'after' } | null;
  /** What else this product's action carries: its own fields, or the message of a 400. */
  readMore: (body: Record<string, unknown>) => More | string;
  itemMeta: (env: C['env'], itemId: string) => Promise<X | null>;
} & ActionNoticeBindings<C['env'], X, More>;

export function createNotifyAction<
  C extends ItemRouteContext<unknown>,
  X extends ActionItem,
  More extends object,
>(b: NotifyActionBindings<C, X, More>) {
  const { json, badRequest, forbidden, notFound } = b.responses;

  const tellAssigned = createActionNotices<C['env'], X, More>(b);

  return async function handleNotifyAction(ctx: C, id: string): Promise<Response> {
    if (ctx.request.method !== 'POST') return notFound();
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    const userId = ctx.verifiedUserId;
    // A signed-in person's assignment: never a guest's, an API token's or a link visitor's.
    if (ctx.token || !userId || userId !== owner || !b.isAccount(userId)) return forbidden();
    const body = await b.readBody(ctx);
    if (body instanceof Response) return body;
    const teamId = optionalId(body.teamId);
    const assigneeUserId = optionalId(body.assigneeUserId);
    const assigneeMemberId = optionalId(body.assigneeMemberId);
    const actionName = typeof body.actionName === 'string' ? body.actionName.trim() : '';
    const description =
      typeof body.description === 'string' && body.description.trim() ? body.description : null;
    const tabId = optionalId(body.tabId);
    const elementId = optionalId(body.elementId);
    if (!teamId || assigneeUserId === false || assigneeMemberId === false) {
      return badRequest('missing teamId');
    }
    const badTarget = tabId === false || elementId === false ? b.badTarget : null;
    if (badTarget?.said === 'first') return badRequest(badTarget.message);
    if ((!assigneeUserId && !assigneeMemberId) || !actionName) {
      return badRequest('missing assigneeUserId/actionName');
    }
    if (badTarget) return badRequest(badTarget.message);
    const more = b.readMore(body);
    if (typeof more === 'string') return badRequest(more);
    if (actionName.length > ACTION_NAME_MAX) return badRequest('actionName too long');
    if (description && description.length > ACTION_DESCRIPTION_MAX) {
      return badRequest('description too long');
    }
    // The caller has joined the team (their token says so) and can open the item (their grant).
    if (!(ctx.teams ?? []).some((t) => t.id === teamId)) return notFound();
    if (!(await b.gateRead(ctx, id))) return notFound();
    // Assigning is an edit (assigned-actions.md §2, §7): a Viewer or Participant, who can open the item and so name
    // it, is refused outright rather than allowed to send email in someone else's name.
    if (!(await b.gateEdit(ctx, id))) return forbidden();
    const item = await b.itemMeta(ctx.env, id);
    if (!item) return notFound();
    const told = await tellAssigned(ctx.env, {
      item,
      assignerId: userId,
      assignerFallbackName: ctx.accountEmail ?? null,
      teamId,
      assigneeUserId,
      assigneeMemberId,
      actionName,
      description,
      more,
      target: tabId && elementId ? { tabId, elementId } : null,
      about: elementId || 'action',
      emails: body.email !== false,
    });
    if (!told) return notFound();
    if (ctx.waitUntil) for (const sent of told.send()) ctx.waitUntil(sent);
    return json({ ok: true }, { status: 202 });
  };
}
