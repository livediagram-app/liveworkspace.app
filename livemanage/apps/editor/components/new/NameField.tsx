'use client';

// The name of someone new: typed, or picked from the account's teams.
import type { Told } from '../person/field-errors';
import { InitialsDisc, PickField } from '../person/PickField';
import { matching, type Teammate } from './usePeople';

export const NameField = ({
  id,
  told,
  value,
  people,
  onType,
  onPick,
}: {
  id: string;
  told: Told;
  value: string;
  people: readonly Teammate[];
  onType: (name: string) => void;
  onPick: (who: Teammate) => void;
}) => (
  <PickField
    id={id}
    told={told}
    value={value}
    found={matching(people, value)}
    offers={people.length > 0}
    heading="From Your Teams"
    placeholder={people.length ? 'Type a name or pick a teammate' : 'Type a name'}
    maxLength={120}
    autoFocus
    onType={onType}
    onPick={onPick}
  >
    {(who) => (
      <>
        <InitialsDisc name={who.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{who.name}</span>
          <span className="block truncate text-[13px] text-body">
            {[who.team, who.email].filter(Boolean).join(', ')}
          </span>
        </span>
      </>
    )}
  </PickField>
);
