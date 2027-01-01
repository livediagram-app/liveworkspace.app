// A person's spaces as something to choose between (./space-choices.tsx, and the Explorer's delete and leave dialogs): from
// accounts' list (`GET /api/account/teams`), whichever page reads it.

import { MY_WORK_NAME } from './own-space';

export type SpaceChoice = {
  /** Its id; `personal` for a My Work not converted yet. */
  id: string;
  name: string;
  /** How many are in it. */
  members: number;
  /** An organisation runs it, so its admins can look in. */
  organisation: boolean;
  own: boolean;
};

/** Accounts' list, as far as this reads it. */
export type ListedSpaces = {
  teams: readonly {
    id: string;
    name: string;
    memberCount: number;
    organisationId?: string | null;
  }[];
  own?: { id: string; name: string; memberCount: number } | null;
  myWork?: { members: number } | null;
  noOwn?: boolean;
  defaultSpace?: { id: string | null; ask: boolean };
};

export const PERSONAL_SPACE = 'personal';

/** Every space they are in, their own first, but `except`. */
export function spaceChoices(list: ListedSpaces, except: string | null = null): SpaceChoice[] {
  const own: SpaceChoice[] = list.own
    ? [
        {
          id: list.own.id,
          name: list.own.name,
          members: list.own.memberCount,
          organisation: false,
          own: true,
        },
      ]
    : list.noOwn
      ? []
      : [
          {
            id: PERSONAL_SPACE,
            name: MY_WORK_NAME,
            members: list.myWork?.members ?? 1,
            organisation: false,
            own: true,
          },
        ];
  return [
    ...own,
    ...list.teams.map((team) => ({
      id: team.id,
      name: team.name,
      members: team.memberCount,
      organisation: Boolean(team.organisationId),
      own: false,
    })),
  ].filter((choice) => choice.id !== except);
}

/** Whether nobody else sees what is put there. */
export const isPrivateChoice = (choice: SpaceChoice): boolean =>
  choice.members <= 1 && !choice.organisation;

/** Which is offered first: one nobody else is in, so nothing is shown to anyone by pressing on. */
export const safestChoice = (choices: readonly SpaceChoice[]): string | null =>
  (choices.find(isPrivateChoice) ?? choices[0])?.id ?? null;

/** The default space among them, by its id, or null when it is none of these. */
export function defaultChoice(list: ListedSpaces): string | null {
  const id = list.defaultSpace?.id ?? null;
  if (id !== null) return id;
  return list.own?.id ?? (list.noOwn ? null : PERSONAL_SPACE);
}

/** Who else would see a file put there. */
export function whoSees(choice: SpaceChoice): string {
  if (isPrivateChoice(choice)) return 'Only you see what’s in it';
  if (choice.members <= 1) return 'Only you are in it, and its organisation’s admins can look in';
  const others = choice.members - 1;
  return `You and ${others} other ${others === 1 ? 'person' : 'people'} see everything in it`;
}
