'use client';

// What a team's admins and members do to it, and the dialogs that ask first (liveworkspace/docs/specs/004-index/
// one-explorer.md "Teams are run in the Explorer"): change a role, remove someone (or withdraw or clear an
// invitation), resend or renew an invitation, edit, leave or delete the team, and turn its join link on and off. One
// hook, so every part of the team's page (teams/page/) acts and words every question the same way.

import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { ConfirmDialog } from '@liveworkspace/ui';
import { useSpacesHere } from '@liveworkspace/ui/own-space';
import {
  isMadeForPerson,
  teamErrorMessage,
  type SpaceEnding,
  type TeamDetails,
  type TeamMember,
  type TeamResult,
  type TeamRole,
} from '../data/teams';
import { useToast } from '../ui/Toasts';
import { defaultChoice, spaceChoices } from '@liveworkspace/ui/space-choice';
import { useTeams } from './context';
import { teamChanges } from '../data/teamChanges';
import { LAST_SPACE, ALREADY_DELETED } from './ending/words';
import { InviteLinkDialog } from './InviteLinkDialog';
import { deleteCopy, lastAdmin, memberName, removalCopy, removalOf, type SpaceWord } from './rules';
import { TeamFormDialog } from './TeamFormDialog';
import {
  clearTeamPageAsk,
  subscribeTeamPageAsk,
  teamPageAsked,
  type TeamPageAsk,
} from './change-organisation-ask';

// Change Organisation's dialog, loaded only when it opens (organisations.md "Changing a team's organisation").
const ChangeOrganisationDialog = lazy(() =>
  import('../organisations/ChangeOrganisationDialog').then((m) => ({
    default: m.ChangeOrganisationDialog,
  })),
);

// Team Logo's dialog, loaded only when it opens (accounts.md "The team's logo").
const SpaceLogoDialog = lazy(() =>
  import('./SpaceLogoDialog').then((m) => ({ default: m.SpaceLogoDialog })),
);

// Deleting or leaving the reader's own space, or the one their new files go to (ending-a-space.md): each asks more than a
// yes, and loads when it opens.
const DeleteSpaceDialog = lazy(() =>
  import('./ending/DeleteSpaceDialog').then((m) => ({ default: m.DeleteSpaceDialog })),
);
const LeaveSpaceDialog = lazy(() =>
  import('./ending/LeaveSpaceDialog').then((m) => ({ default: m.LeaveSpaceDialog })),
);

type Asking =
  | { kind: 'logo' }
  | { kind: 'remove'; member: TeamMember; self: boolean }
  | { kind: 'delete' }
  | { kind: 'edit' }
  | { kind: 'link' }
  | { kind: 'organisation' }
  | null;

export type TeamActions = {
  /** Whether the space is a My Work that isn't an ordinary space yet (accounts.md "Sharing My Work"): the reader's `own`,
   *  or one they were added to. It has no name, logo, organisation or Delete Team, and its owner is always in it. */
  myWork: 'own' | 'theirs' | null;
  /** Whether it is the reader's own space. */
  isOwn: boolean;
  /** Why it can't be deleted or left just now: it is the only space they have. Null when it can. */
  lastSpace: string | null;
  /** What its actions call it: "Edit Team", "Leave Space". */
  word: SpaceWord;
  /** Its name and logo are its admins' to change. */
  canEdit: boolean;
  /** It can be in an organisation: any space but one made for a person (own-space.md "The mark"). */
  canOrganise: boolean;
  /** Its admins delete it, unless it is a My Work not converted yet. */
  canDelete: boolean;
  /** Whether a member is the owner of the My Work this is. */
  isOwner: (m: TeamMember) => boolean;
  admin: boolean;
  rule: ReturnType<typeof lastAdmin>;
  me: TeamMember | undefined;
  isSelf: (m: TeamMember) => boolean;
  /** Where the keyboard goes when the row it was on leaves (the team's options button). */
  homeRef: RefObject<HTMLButtonElement | null>;
  changeRole: (member: TeamMember, role: TeamRole) => Promise<void>;
  askRemove: (member: TeamMember) => void;
  askLeave: () => void;
  askDelete: () => void;
  askEdit: () => void;
  askLink: () => void;
  /** Change Organisation (the team's admins): a new organisation, or a request to an existing one. */
  askOrganisation: () => void;
  /** Team Logo (the team's admins, and its organisation's), where the host can set one; null where it can't. */
  askLogo: (() => void) | null;
  resend: (member: TeamMember) => Promise<void>;
  inviteAgain: (member: TeamMember) => Promise<void>;
  /** The join link turned on (a new one when `fresh`), or off. */
  setLink: (on: boolean) => Promise<TeamResult<unknown>>;
  /** The question being asked, if any, to render once. */
  dialogs: ReactNode;
};

export function useTeamActions({
  details,
  reload,
  viewerId,
  onGone,
  takesAsks = false,
  beforeAdding,
}: {
  details: TeamDetails;
  /** Asked before the join link is turned on; false leaves it as it is. */
  beforeAdding?: () => Promise<boolean>;
  reload: () => void;
  viewerId?: string | null;
  onGone: () => void;
  /** The team's page: it opens the dialog the sidebar's team menu or the Inbox asked for (change-organisation-ask). */
  takesAsks?: boolean;
}): TeamActions {
  const teams = useTeams();
  const toast = useToast();
  const { team } = details;
  const admin = team.myRole === 'admin';
  const { own } = useSpacesHere();
  // The space a request that names none means.
  const isOwn = Boolean(own?.converted) && team.id === own?.id;
  const madeForPerson = isOwn || isMadeForPerson(team, teams.myTeams);
  const owner = madeForPerson ? null : myWorkOwner(team.id);
  const myWork = owner === null ? null : owner === viewerId ? 'own' : 'theirs';
  const word: SpaceWord = myWork ? 'My Work' : madeForPerson ? 'Space' : 'Team';
  const canEdit = admin && !myWork;
  const canOrganise = canEdit && !madeForPerson;
  const lastRule = lastAdmin(details.members, team.myMemberId);
  // Nobody gives up the last space they have; the page knows once accounts' list is read, and the server says so anyway.
  const mine = teams.myTeams;
  const inIt = team.myMemberId !== null;
  const lastSpace = mine && inIt && spaceChoices(mine, team.id).length === 0 ? LAST_SPACE : null;
  // The last one out of a space deletes it. Alone in their own, Delete Space asks what becomes of its files.
  const rule = {
    ...lastRule,
    canLeave:
      lastRule.canLeave && myWork !== 'own' && !(isOwn && lastRule.alone) && lastSpace === null,
  };
  const asksMore = isOwn || (mine !== null && inIt && defaultChoice(mine) === team.id);
  const me = details.members.find((m) => m.id === team.myMemberId);
  // The dialog an ask opens, if the person may: Leave Team when they may leave, the rest for its admins.
  const fromAsk = (ask: TeamPageAsk | null): Asking => {
    if (!ask) return null;
    if (ask === 'leave')
      return me && rule.canLeave ? { kind: 'remove', member: me, self: true } : null;
    if (ask === 'organisation') return canOrganise ? { kind: ask } : null;
    // A My Work is run on its People tab: nothing of it to edit.
    return canEdit ? { kind: ask } : null;
  };
  const fromAskNow = useRef(fromAsk);
  useEffect(() => {
    fromAskNow.current = fromAsk;
  });
  // Opened from the sidebar's team menu, or the Inbox's "Change Organisation": that dialog opens with the page, and
  // when the page is already open, as the ask arrives (opening it again doesn't mount it again: Work Tracker 1783).
  const pending = useSyncExternalStore(
    subscribeTeamPageAsk,
    () => (takesAsks ? teamPageAsked(team.id) : null),
    () => null,
  );
  const [asking, setAsking] = useState<Asking>(() =>
    takesAsks ? fromAsk(teamPageAsked(team.id)) : null,
  );
  useEffect(() => {
    if (!pending) return;
    const next = fromAskNow.current(pending);
    if (!next) clearTeamPageAsk(team.id);
    else setAsking((now) => (now?.kind === next.kind ? now : next));
  }, [pending, team.id]);
  // Taken once its dialog closes, not as the page mounts: the page can mount twice as it opens, and the second mount
  // must still open it. A later visit then opens nothing.
  const wasAsking = useRef(asking !== null);
  useEffect(() => {
    if (asking) wasAsking.current = true;
    else if (wasAsking.current) {
      wasAsking.current = false;
      if (takesAsks) clearTeamPageAsk(team.id);
    }
  }, [asking, team.id, takesAsks]);
  const homeRef = useRef<HTMLButtonElement | null>(null);
  const isSelf = (m: TeamMember) =>
    (team.myMemberId !== null && m.id === team.myMemberId) ||
    (m.userId !== null && m.userId === viewerId);
  const organisationName =
    teams.organisations.find((o) => o.id === team.organisationId)?.name ??
    team.organisation ??
    null;

  // Named by its team, so the refusal still says where it happened in the notification list.
  const fail = (error: string) => toast.error(`${team.name}: ${teamErrorMessage(error)}`);

  function alreadyDeleted(result: TeamResult<unknown>) {
    setAsking(null);
    // Out of the sidebar at once, and the list read again.
    teamChanges.gone(team.id);
    teams.teamsChanged();
    toast.show(ALREADY_DELETED);
    onGone();
    return result;
  }

  async function changeRole(member: TeamMember, role: TeamRole) {
    if (!teams.host) return;
    const result = await teams.host.setRole(team.id, member.id, role);
    if (!result.ok) fail(result.error);
    reload();
  }

  async function remove(
    member: TeamMember,
    self: boolean,
    // From a dialog that stays open to say why it was refused.
    ending?: Pick<SpaceEnding, 'defaultSpaceId'>,
  ): Promise<TeamResult<unknown>> {
    if (!ending) setAsking(null);
    const result = await teams.removeMember(team.id, member.id, ending);
    // Somebody deleted it while they were leaving: there is no page to stay on.
    if (!result.ok && self && result.error === 'not_found') return alreadyDeleted(result);
    if (!result.ok && ending) return result;
    setAsking(null);
    if (!result.ok) {
      fail(result.error);
      reload();
      return result;
    }
    if (self || result.value.teamDeleted) {
      toast.show(
        result.value.teamDeleted ? `${team.name} was deleted.` : `You left ${team.name}.`,
        { tone: 'success' },
      );
      onGone();
      return result;
    }
    // Focus was handed back to the button on a row that is about to go: keep it on the team instead, so the
    // keyboard isn't dropped on the page's body when the list reloads.
    const active = document.activeElement;
    const row = active?.closest('[data-team-member]')?.getAttribute('data-team-member');
    if (active === document.body || row === member.id) {
      homeRef.current?.focus({ preventScroll: true });
    }
    reload();
    return result;
  }

  async function deleteTeam(ending?: SpaceEnding): Promise<TeamResult<unknown>> {
    if (!ending) setAsking(null);
    const result = await teams.remove(team.id, ending);
    if (!result.ok && result.error === 'not_found') return alreadyDeleted(result);
    if (!result.ok) {
      if (!ending) fail(result.error);
      return result;
    }
    setAsking(null);
    toast.show(`${team.name} was deleted.`, { tone: 'success' });
    onGone();
    return result;
  }

  async function resend(member: TeamMember) {
    if (!teams.host || !member.email) return;
    const result = await teams.host.resendInvite(team.id, member.id);
    if (!result.ok) {
      fail(result.error);
      return;
    }
    toast.show(`Invitation sent again to ${member.email}.`, { tone: 'success' });
    reload();
  }

  async function inviteAgain(member: TeamMember) {
    if (!teams.host || !member.email) return;
    const result = await teams.host.invite(team.id, { email: member.email, role: member.role });
    if (!result.ok) {
      fail(result.error);
      return;
    }
    toast.show(`Invitation sent to ${member.email}.`, { tone: 'success' });
    reload();
  }

  async function setLink(on: boolean): Promise<TeamResult<unknown>> {
    if (on && beforeAdding && !(await beforeAdding())) return { ok: true, value: null };
    if (!teams.host) return { ok: false, error: 'unavailable' };
    const result = on
      ? await teams.host.resetInviteLink(team.id)
      : await teams.host.clearInviteLink(team.id);
    reload();
    return result;
  }

  const removing = asking?.kind === 'remove' ? asking : null;
  const removeWords = removing
    ? removalCopy(
        removalOf(removing.member, removing.self),
        memberName(removing.member, removing.self),
        team.name,
        rule.alone,
        word,
      )
    : null;
  const deleteWords = deleteCopy(team.name, word);
  const leavingWithMore = removing?.self && asksMore ? removing.member : null;

  const dialogs = (
    <>
      {leavingWithMore ? (
        <Suspense fallback={null}>
          <LeaveSpaceDialog
            space={team}
            alone={rule.alone ? removeWords : null}
            onClose={() => setAsking(null)}
            onLeave={(ending) => remove(leavingWithMore, true, ending)}
          />
        </Suspense>
      ) : removing && removeWords ? (
        <ConfirmDialog
          open
          title={removeWords.title}
          message={removeWords.message}
          confirmLabel={removeWords.confirm}
          focusCancel={removing.self}
          onCancel={() => setAsking(null)}
          onConfirm={() => void remove(removing.member, removing.self)}
        />
      ) : null}
      {asking?.kind === 'delete' && lastSpace ? (
        <ConfirmDialog
          open
          title={`${team.name} Can’t Be Deleted`}
          message={lastSpace}
          confirmLabel="OK"
          cancelLabel={null}
          onCancel={() => setAsking(null)}
          onConfirm={() => setAsking(null)}
        />
      ) : asking?.kind === 'delete' && asksMore ? (
        <Suspense fallback={null}>
          <DeleteSpaceDialog
            space={team}
            own={isOwn}
            onClose={() => setAsking(null)}
            onDelete={deleteTeam}
          />
        </Suspense>
      ) : asking?.kind === 'delete' ? (
        <ConfirmDialog
          open
          title={deleteWords.title}
          message={deleteWords.message}
          confirmLabel={deleteWords.confirm}
          onCancel={() => setAsking(null)}
          onConfirm={() => void deleteTeam()}
        />
      ) : null}
      {asking?.kind === 'edit' ? (
        <TeamFormDialog
          mode="edit"
          word={madeForPerson ? 'space' : 'team'}
          initial={{ name: team.name, organisation: null }}
          organisationRow={
            canOrganise && teams.host?.changeOrganisation
              ? {
                  name: organisationName,
                  pending: team.pendingOrganisation?.name ?? null,
                  onChange: () => setAsking({ kind: 'organisation' }),
                }
              : null
          }
          onClose={() => setAsking(null)}
          onSubmit={async (input) => {
            // The organisation is renamed on its own page: the team's name alone.
            const result = await teams.update(team.id, { name: input.name });
            if (result.ok) {
              setAsking(null);
              reload();
            }
            return result;
          }}
        />
      ) : null}
      {asking?.kind === 'logo' && teams.host?.setTeamLogo ? (
        <Suspense fallback={null}>
          <SpaceLogoDialog
            kind={madeForPerson ? 'space' : 'team'}
            name={team.name}
            current={team.logo ?? null}
            onSave={(logo) => teams.host!.setTeamLogo!(team.id, logo)}
            onClose={() => setAsking(null)}
            onSaved={(logo) => {
              // The sidebar's icon wears it at once (accounts.md "The team's logo"); the page reads it again.
              void import('./team-logos').then((m) =>
                m.teamLogoStore(teams.host)?.setOwn(team.id, logo),
              );
              toast.show(`${word} logo ${logo ? 'saved' : 'removed'}.`, { tone: 'success' });
              reload();
            }}
          />
        </Suspense>
      ) : null}
      {asking?.kind === 'organisation' ? (
        <Suspense fallback={null}>
          <ChangeOrganisationDialog
            team={{
              id: team.id,
              name: team.name,
              organisationId: team.organisationId ?? null,
              organisation: organisationName,
              pending: team.pendingOrganisation ?? null,
            }}
            onClose={() => setAsking(null)}
            onDone={reload}
          />
        </Suspense>
      ) : null}
      {asking?.kind === 'link' && teams.host ? (
        <InviteLinkDialog
          teamName={team.name}
          link={details.inviteLink ?? null}
          onClose={() => setAsking(null)}
          onReset={() => setLink(true)}
          onClear={() => setLink(false)}
        />
      ) : null}
    </>
  );

  return {
    myWork,
    isOwn: isOwn || myWork === 'own',
    lastSpace,
    word,
    canEdit,
    canOrganise,
    canDelete: canEdit,
    isOwner: (m) => owner !== null && m.userId === owner,
    admin,
    rule,
    me,
    isSelf,
    homeRef,
    changeRole,
    askRemove: (member) => setAsking({ kind: 'remove', member, self: isSelf(member) }),
    askLeave: () => {
      if (me) setAsking({ kind: 'remove', member: me, self: true });
    },
    askDelete: () => setAsking({ kind: 'delete' }),
    askEdit: () => setAsking({ kind: 'edit' }),
    askLink: () => setAsking({ kind: 'link' }),
    askOrganisation: () => setAsking({ kind: 'organisation' }),
    askLogo: canEdit && teams.host?.setTeamLogo ? () => setAsking({ kind: 'logo' }) : null,
    resend,
    inviteAgain,
    setLink,
    dialogs,
  };
}
