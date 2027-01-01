// Accounts' list of the person's spaces as the page's own-space store takes it (@liveworkspace/ui/own-space): the
// Explorer's, and an editor's, which reads the list for its open file.

import type { SpacesHere } from '@liveworkspace/ui/own-space';
import { MY_WORK_NAME } from '@liveworkspace/ui/own-space';
import type { MyTeams } from './teams';

export function spacesHereOf(
  list: Pick<MyTeams, 'own' | 'myWork' | 'teams' | 'noOwn'>,
): SpacesHere {
  const { own, myWork } = list;
  return {
    own: own
      ? { id: own.id, name: own.name, role: own.role, converted: true }
      : myWork
        ? { id: myWork.id, name: MY_WORK_NAME, role: 'admin', converted: false }
        : null,
    ...(!own && list.noOwn === true ? { none: true } : {}),
    members: own?.memberCount ?? myWork?.members ?? 1,
    // Its organisation's admins can open a team nobody else is in.
    alone: new Set(
      list.teams.filter((t) => t.memberCount <= 1 && !t.organisationId).map((t) => t.id),
    ),
    myWorksOf: new Set(list.teams.flatMap((t) => (t.myWorkOf ? [t.myWorkOf.id] : []))),
  };
}
