'use client';

// Change Organisation (liveworkspace/docs/specs/003-accounts/organisations.md "Changing a team's organisation"): a team's
// admins move it into a new organisation they name, or ask an existing one, found by name, to take it in. Where the team
// is now and any request waiting are said first; a taken name offers only Ask to Join, one the person runs Move Here.
// The team stays where it is until an organisation's admins approve. A team in one may also be removed from it, to stand
// on its own; an organisation left with no team then closes.

import { useEffect, useId, useState } from 'react';
import { SegmentedToggle } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { organisationHeroArt } from '@liveworkspace/ui/dialog-hero-art/organisation';
import { teamErrorMessage, type NamedOrganisation } from '../data/teams';
import { useOptionalExplorer } from '../explorer/context';
import { useTeams } from '../teams/context';
import { useOrganisationNameCheck } from '../teams/organisation-name';
import { ORGANISATION_MAX, ORGANISATION_TAKEN_HINT } from '../teams/rules';
import { TEAM_FIELD } from '../teams/TeamFormDialog';
import { useToast } from '../ui/Toasts';
import { FormDialog } from './OrganisationDialogs';
import { PILL } from './styles';

/** Characters a search needs (the server's SEARCH_MIN) and how long typing rests before it runs. */
export const SEARCH_MIN = 3;
const SEARCH_DELAY_MS = 300;

type Path = 'create' | 'join' | 'remove';

const PATHS = [
  {
    value: 'create',
    label: 'Create New Organisation',
    description: 'Name a new organisation, run by you, and move the team into it',
  },
  {
    value: 'join',
    label: 'Join an Existing One',
    description: 'Find an organisation by name and ask its admins to add the team',
  },
] as const;

const REMOVE_PATH = {
  value: 'remove',
  label: 'Remove From Organisation',
  description: 'Take the team out, so it stands on its own',
} as const;

export function ChangeOrganisationDialog({
  team,
  onClose,
  onDone,
}: {
  team: {
    id: string;
    name: string;
    organisationId: string | null;
    organisation: string | null;
    pending: { organisationId: string; name: string } | null;
  };
  onClose: () => void;
  onDone: () => void;
}) {
  const { host, organisations, teamsChanged } = useTeams();
  const onWorkspace = useOptionalExplorer()?.onWorkspace;
  const toast = useToast();
  const runs = organisations.filter((o) => o.role === 'admin');
  const [path, setPath] = useState<Path>('create');
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<NamedOrganisation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameField = useId();
  const searchField = useId();
  const [match, takenBy] = useOrganisationNameCheck(
    path === 'create' ? host?.searchOrganisations : undefined,
    name,
    runs,
  );
  const found = useSearch(path === 'join' ? query : '');
  const runsIt = (org: NamedOrganisation) => runs.some((o) => o.id === org.id);

  // What the button does: make the named one, ask (or move into) the one the name or the search found.
  const target: NamedOrganisation | null =
    path === 'join'
      ? chosen
      : match.state === 'taken' || match.state === 'runs'
        ? match.organisation
        : null;
  const here = target !== null && target.id === team.organisationId;
  const submit =
    path === 'create' && !target
      ? busy
        ? 'Creating…'
        : 'Create Organisation'
      : target && runsIt(target)
        ? busy
          ? 'Moving…'
          : 'Move Here'
        : busy
          ? 'Asking…'
          : 'Ask to Join';
  const disabled =
    path === 'remove'
      ? false
      : here || (path === 'create' ? !name.trim() || match.state === 'checking' : !chosen);
  const submitLabel =
    path === 'remove'
      ? busy
        ? 'Removing…'
        : `Remove From ${team.organisation ?? 'Organisation'}`
      : submit;

  const remove = async () => {
    if (!host?.removeFromOrganisation) return;
    setBusy(true);
    setError(null);
    const result = await host.removeFromOrganisation(team.id);
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    onWorkspace?.('Organisation.TeamRemoved');
    toast.show(
      result.value.deleted
        ? `${team.name} is on its own now. ${team.organisation ?? 'Its organisation'} had no other team, so it was deleted.`
        : `${team.name} is on its own now.`,
      { tone: 'success' },
    );
    teamsChanged();
    onDone();
    onClose();
  };

  const go = async () => {
    if (!host?.changeOrganisation) return;
    setBusy(true);
    setError(null);
    const result = await host.changeOrganisation(
      team.id,
      target ? { organisationId: target.id } : { name: name.trim() },
    );
    setBusy(false);
    if (!result.ok) {
      // Taken since it was checked: the field says so, and the button asks to join it.
      if (result.organisation && path === 'create') return takenBy(result.organisation);
      return setError(teamErrorMessage(result.error));
    }
    const into = target?.name ?? name.trim();
    toast.show(
      result.value.moved
        ? `${team.name} is in ${into} now.`
        : `Asked ${into}’s admins to add ${team.name}. It stays where it is until one approves.`,
      { tone: 'success' },
    );
    teamsChanged();
    onDone();
    onClose();
  };

  return (
    <FormDialog
      art={organisationHeroArt}
      title="Change Organisation"
      subtitle={
        team.organisation
          ? `${team.name} is in ${team.organisation}.`
          : `${team.name} is on its own, in no organisation.`
      }
      submit={submitLabel}
      busy={busy}
      disabled={disabled}
      error={error}
      onClose={onClose}
      onSubmit={() => void (path === 'remove' ? remove() : go())}
    >
      {team.pending ? (
        <Callout tone="warning">
          Waiting for <bdi className="font-semibold">{team.pending.name}</bdi> to approve. Asking
          another organisation replaces this request.
        </Callout>
      ) : null}
      <SegmentedToggle
        label="How to change it"
        value={path}
        onChange={(next) => {
          setPath(next);
          setError(null);
        }}
        options={
          team.organisationId && host?.removeFromOrganisation ? [...PATHS, REMOVE_PATH] : PATHS
        }
        fill
      />
      {path === 'remove' ? (
        <Callout tone="warning">
          <bdi className="font-semibold">{team.name}</bdi> leaves{' '}
          <bdi className="font-semibold">{team.organisation}</bdi> and stands on its own, listed
          with your other spaces. Its admins no longer run it, and Pro paid by the organisation ends
          for it. If it is the organisation’s last team, the organisation is deleted.
        </Callout>
      ) : path === 'create' ? (
        <div>
          <label
            htmlFor={nameField}
            className="text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Organisation name
          </label>
          <input
            id={nameField}
            autoFocus
            maxLength={ORGANISATION_MAX}
            placeholder="Northwind Ltd"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-describedby={`${nameField}-hint`}
            aria-invalid={match.state === 'taken' || undefined}
            className={`${TEAM_FIELD} mt-1.5`}
          />
          <p
            id={`${nameField}-hint`}
            aria-live="polite"
            data-organisation-match={match.state}
            className={`mt-1 text-xs ${
              match.state === 'taken'
                ? 'font-medium text-amber-800 dark:text-amber-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {here
              ? `${team.name} is already in it.`
              : match.state === 'taken'
                ? `${ORGANISATION_TAKEN_HINT} Until one approves, ${team.name} stays where it is.`
                : match.state === 'runs'
                  ? `You run ${match.organisation.name}, so ${team.name} moves into it now.`
                  : `A new organisation, run by you. ${team.name} moves into it now.`}
          </p>
        </div>
      ) : (
        <div>
          <label
            htmlFor={searchField}
            className="text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Find an organisation
          </label>
          <input
            id={searchField}
            type="search"
            autoFocus
            maxLength={ORGANISATION_MAX}
            placeholder="Search by name"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setChosen(null);
            }}
            aria-describedby={`${searchField}-hint`}
            className={`${TEAM_FIELD} mt-1.5`}
          />
          <p
            id={`${searchField}-hint`}
            aria-live="polite"
            className="mt-1 text-xs text-slate-500 dark:text-slate-400"
          >
            {query.trim().length < SEARCH_MIN
              ? `Type at least ${SEARCH_MIN} letters. Only names are shown.`
              : found.state === 'searching' || found.state === 'idle'
                ? 'Searching…'
                : found.state === 'failed'
                  ? found.error
                  : found.matches.length === 0
                    ? 'No organisation by that name.'
                    : 'Choose one. Its admins decide whether to add the team.'}
          </p>
          {found.state === 'done' && found.matches.length > 0 ? (
            <ul
              role="radiogroup"
              aria-label="Organisations"
              className="m-0 mt-2 flex list-none flex-col gap-1 p-0"
            >
              {found.matches.map((org) => {
                const current = org.id === team.organisationId;
                const picked = chosen?.id === org.id;
                return (
                  <li key={org.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      disabled={current}
                      data-organisation-result={org.id}
                      onClick={() => setChosen(org)}
                      className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-default ${
                        picked
                          ? 'bg-brand-50 text-brand-900 ring-1 ring-brand-300 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/40'
                          : 'text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <bdi className="min-w-0 truncate font-medium">{org.name}</bdi>
                      {current ? (
                        <span className={PILL}>
                          <span className="text-optical-line">Current</span>
                        </span>
                      ) : runsIt(org) ? (
                        <span className={PILL}>
                          <span className="text-optical-line">You run it</span>
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      )}
    </FormDialog>
  );
}

type Found =
  | { state: 'idle' }
  | { state: 'searching' }
  | { state: 'done'; matches: NamedOrganisation[] }
  | { state: 'failed'; error: string };

/** The organisations whose name starts with `query` (or one of its words), once typing rests, from SEARCH_MIN. */
function useSearch(query: string): Found {
  const { host } = useTeams();
  const typed = query.trim();
  const [found, setFound] = useState<{ q: string; found: Found }>({
    q: '',
    found: { state: 'idle' },
  });
  useEffect(() => {
    if (typed.length < SEARCH_MIN || !host?.searchOrganisations) return;
    const search = host.searchOrganisations;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(typed, controller.signal).then(
        ({ matches }) => setFound({ q: typed, found: { state: 'done', matches } }),
        (e: unknown) => {
          if (controller.signal.aborted) return;
          const status = (e as { status?: number }).status;
          setFound({
            q: typed,
            found: {
              state: 'failed',
              error: teamErrorMessage(status === 429 ? 'rate_limited' : 'offline'),
            },
          });
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed, host]);
  if (typed.length < SEARCH_MIN) return { state: 'idle' };
  // Typed but not yet asked (typing hasn't rested): searching, as far as the hint goes.
  return found.q === typed ? found.found : { state: 'searching' };
}
