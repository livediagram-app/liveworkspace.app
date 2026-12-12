'use client';

// An organisation name checked as it is typed (liveworkspace/docs/specs/003-accounts/organisations.md "Organisation
// names are unique"): New Team's Organisation field, the welcome's Team step and Change Organisation's Create New
// Organisation each say, under the field, whether the name is free, another organisation's (Ask to Join is then the
// only way on) or one the person runs. The server refuses a taken name whatever this says; `takenBy` takes its answer.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { NamedOrganisation, TeamsHost } from '../data/teams';
import type { OrganisationMatch } from './rules';

/** How long typing rests before the name is checked. */
export const NAME_CHECK_DELAY_MS = 350;

const IDLE: OrganisationMatch = { state: 'idle' };

/** What an exact match means to this person: one they run, or another's. */
export function matchOf(
  exact: NamedOrganisation | null,
  runs: readonly { id: string }[],
): OrganisationMatch {
  if (!exact) return { state: 'free' };
  return runs.some((o) => o.id === exact.id)
    ? { state: 'runs', organisation: exact }
    : { state: 'taken', organisation: exact };
}

/**
 * The typed `name`'s match, checked once typing rests (each name once: going back to one already checked asks
 * nothing). A failed check is `idle`: the server still refuses a taken name. `takenBy` records the organisation a
 * refusal named, for the name as it is now.
 */
export function useOrganisationNameCheck(
  search: TeamsHost['searchOrganisations'] | undefined,
  name: string,
  runs: readonly { id: string }[],
  delay = NAME_CHECK_DELAY_MS,
): [OrganisationMatch, (organisation: NamedOrganisation) => void] {
  const typed = name.trim();
  const known = useRef(new Map<string, NamedOrganisation | null>());
  // The answer for one name: its exact match (or none), still checking, or a check that failed.
  const [answer, setAnswer] = useState<{
    name: string;
    exact: NamedOrganisation | null | 'checking' | 'failed';
  }>({ name: '', exact: 'failed' });

  useEffect(() => {
    if (!typed || !search) return;
    const seen = known.current.get(typed);
    if (seen !== undefined) {
      setAnswer({ name: typed, exact: seen });
      return;
    }
    setAnswer({ name: typed, exact: 'checking' });
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(typed, controller.signal).then(
        ({ exact }) => {
          known.current.set(typed, exact);
          setAnswer({ name: typed, exact });
        },
        () => {
          if (!controller.signal.aborted) setAnswer({ name: typed, exact: 'failed' });
        },
      );
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed, search, delay]);

  const takenBy = useCallback(
    (organisation: NamedOrganisation) => {
      known.current.set(typed, organisation);
      setAnswer({ name: typed, exact: organisation });
    },
    [typed],
  );

  // An answer for another name than the one typed now (or none typed) is nothing yet.
  if (!typed || answer.name !== typed || answer.exact === 'failed') return [IDLE, takenBy];
  if (answer.exact === 'checking') return [{ state: 'checking' }, takenBy];
  return [matchOf(answer.exact, runs), takenBy];
}
