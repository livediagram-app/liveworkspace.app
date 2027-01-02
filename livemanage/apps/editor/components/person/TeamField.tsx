'use client';

// The team someone is in: typed, or the name of one of the account's own teams, copied.
import type { TeamRef } from '@liveworkspace/explorer';
import { suggest, unlessSaid } from '@/lib/person/suggest';
import { Quiet } from './bits';
import { Field } from './Form';
import { InitialsDisc, PickField } from './PickField';

export function TeamField({
  value,
  teams,
  compact = false,
  wrong,
  onChange,
}: {
  value: string;
  teams: readonly TeamRef[];
  /** Beside other fields: their height, and no note under it. */
  compact?: boolean;
  wrong?: string | undefined;
  onChange: (team: string) => void;
}) {
  const own = teams
    .map((team) => ({ key: team.id, name: team.name }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <Field
      label="Team"
      wrong={wrong}
      note={
        compact ? null : <Quiet>Groups them in the sidebar. It shares nothing with the team.</Quiet>
      }
    >
      {(id, told) => (
        <PickField
          id={id}
          told={told}
          tall={!compact}
          value={value}
          found={unlessSaid(suggest([own], value), value)}
          offers={own.length > 0}
          heading="Your Teams"
          placeholder={
            teams.length === 0
              ? 'Type a team'
              : compact
                ? 'Pick or type a team'
                : 'Type a team, or pick one of yours'
          }
          maxLength={200}
          onType={onChange}
          onPick={(team) => onChange(team.name)}
        >
          {(team) => (
            <>
              <InitialsDisc name={team.name} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                {team.name}
              </span>
            </>
          )}
        </PickField>
      )}
    </Field>
  );
}
