'use client';

// A team's own menu in the sidebar (one-explorer.md "The sidebar"), loaded when it first opens (rowMenus.tsx), so the
// Explorer's first load carries none of it (site.md "Performance and limits").

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { MenuActionRow, MenuGroupSeparator, MenuHeader, PortalMenu } from '../ui/Menu';
import {
  LinkIcon,
  LogOutIcon,
  NewFolderIcon,
  OpenIcon,
  OrganisationIcon,
  PencilIcon,
  TeamIcon,
  TrashIcon,
} from '../ui/icons';
import { useExplorer } from './context';
import { teamKey } from './sidebar/expansion';
import { teamFilesView } from '../views';
import { useTeams } from '../teams/context';
import { useTeamDetails } from '../teams/team-details';
import { lastAdmin } from '../teams/rules';
import { askTeamPage, type TeamPageAsk } from '../teams/change-organisation-ask';

/** A team's own menu in the sidebar: Open, New Folder at its root, People, and (as the team's page offers them) Edit
 *  Team, Invite Link and Change Organisation for its admins, Leave Team, and Delete Team for its admins. The team's
 *  dialogs open on its page (askTeamPage), so they behave as there. Its role is read as the menu opens. */
export function TeamMenu({
  team,
  anchor,
  onClose,
  onRename,
}: {
  team: { id: string; name: string };
  anchor: HTMLElement | null;
  onClose: () => void;
  onRename?: (folderId: string) => void;
}) {
  const { folders, navigate, expansion, setRenamingId, view } = useExplorer();
  const { host: teamsHost } = useTeams();
  const [load] = useTeamDetails(team.id);
  const rename = onRename ?? setRenamingId;
  const details = load.state === 'found' ? load.details : null;
  // Someone's My Work is run on its People tab: nothing of it to edit, move or delete (accounts.md "Sharing My Work").
  const myWork = myWorkOwner(team.id) !== null;
  const admin = details?.team.myRole === 'admin' && !myWork;
  const canLeave =
    !!details &&
    details.team.myMemberId !== null &&
    lastAdmin(details.members, details.team.myMemberId).canLeave;
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const open = (kind: TeamPageAsk) =>
    run(() => {
      askTeamPage(team.id, kind);
      // Its page opens the dialog where it already stands (any tab); from elsewhere the team opens on Files.
      if (!(view.kind === 'team' && view.id === team.id)) navigate(teamFilesView(team.id));
    });
  return (
    <PortalMenu anchor={anchor} onClose={onClose} label={`Actions for ${team.name}`}>
      <MenuHeader title={team.name} />
      <MenuActionRow
        label="Open"
        icon={<OpenIcon />}
        onClick={run(() => navigate(teamFilesView(team.id)))}
      />
      <MenuActionRow
        label="New Folder"
        icon={<NewFolderIcon />}
        onClick={run(() => {
          expansion.expand(teamKey(team.id));
          void folders
            .create({ name: 'New Folder', parentId: null, teamId: team.id })
            .then((made) => made && rename(made.id));
        })}
      />
      <MenuActionRow
        label="People"
        icon={<TeamIcon />}
        onClick={run(() => navigate({ kind: 'team', id: team.id, tab: 'people' }))}
      />
      {admin ? (
        <>
          <MenuGroupSeparator />
          <MenuActionRow label="Edit Team" icon={<PencilIcon />} onClick={open('edit')} />
          <MenuActionRow label="Invite Link" icon={<LinkIcon />} onClick={open('link')} />
          {teamsHost?.changeOrganisation ? (
            <MenuActionRow
              label="Change Organisation"
              icon={<OrganisationIcon />}
              onClick={open('organisation')}
            />
          ) : null}
        </>
      ) : null}
      {canLeave || admin ? <MenuGroupSeparator /> : null}
      {canLeave ? (
        <MenuActionRow
          label={myWork ? 'Leave My Work' : 'Leave Team'}
          icon={<LogOutIcon />}
          onClick={open('leave')}
        />
      ) : null}
      {admin ? (
        <MenuActionRow label="Delete Team" icon={<TrashIcon />} onClick={open('delete')} />
      ) : null}
    </PortalMenu>
  );
}
