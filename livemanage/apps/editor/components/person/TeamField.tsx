'use client';

// The team someone is in: typed, or the name of one of the account's own teams, copied.
import type { TeamRef } from '@liveworkspace/explorer';
import { Quiet } from './bits';
import { Field } from './Form';
import { InitialsDisc, PickField } from './PickField';

export function TeamField({
  value,
  teams,
  compact = false,
  onChange,
}: {
  value: string;
  teams: readonly TeamRef[];
  /** Beside other fields: their height, and no note under it. */
  compact?: boolean;
  onChange: (team: string) => void;
}) {
  const typed = value.trim().toLowerCase();
  const found = teams
    .filter((team) => team.name.toLowerCase().includes(typed))
    .map((team) => ({ key: team.id, name: team.name }));
  return (
    <Field label="Team">
      {(id) => (
        <>
          <PickField
            id={id}
            tall={!compact}
            value={value}
            found={found}
            heading="Your Teams"
            placeholder={
              teams.length && !compact ? 'Type a team, or pick one of yours' : 'Type a team'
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
          {compact ? null : (
            <Quiet>Groups them in the sidebar. It shares nothing with the team.</Quiet>
          )}
        </>
      )}
    </Field>
  );
}
