'use client';

// New Team and Edit Team (livediagram's TeamFormModal): a name and an optional organisation. Made, the team opens;
// edited, the card reads it again. A refusal is said under the fields and the dialog stays. The Organisation field's
// name is checked as it is typed (organisations.md "Organisation names are unique"): another organisation's name
// turns Create Team into Create and Ask to Join, one the person runs makes the team in it. Edit Team names the team's
// organisation (and any request waiting) with Change Organisation beside it.

import { useId, useState, type FormEvent } from 'react';
import {
  TEAM_CREATE_UNCONFIRMED,
  teamErrorMessage,
  type TeamResult,
  type TeamsHost,
} from '../data/teams';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamHeroArt } from '@liveworkspace/ui/dialog-hero-art/team';
import { Dialog, DialogFooter } from '../ui/Dialog';
import { RefreshTeamsButton } from './RefreshTeamsButton';
import { useTeams } from './context';
import { useOrganisationNameCheck } from './organisation-name';
import {
  ORGANISATION_HINT,
  ORGANISATION_MAX,
  ORGANISATION_TAKEN_HINT,
  organisationRunsHint,
  TEAM_NAME_MAX,
  type OrganisationMatch,
} from './rules';

export const TEAM_FIELD =
  'w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export function TeamFormDialog({
  mode,
  initial,
  onSubmit,
  onRefresh,
  onClose,
  inOrganisation = null,
  organisationRow = null,
  search,
}: {
  mode: 'create' | 'edit';
  initial?: { name: string; organisation: string | null };
  /** The name check's search, outside the Explorer's teams (the pricing page); inside, the Explorer's own. */
  search?: TeamsHost['searchOrganisations'];
  /** Edit Team: the team's organisation now (null on its own), any request waiting, and Change Organisation. */
  organisationRow?: {
    name: string | null;
    pending: string | null;
    onChange: () => void;
  } | null;
  /** The organisation it is made in, named in the subtitle; without one (a new team in a new organisation), the
   *  Organisation field names the new one. Editing never shows it: an organisation is renamed on its own page. */
  inOrganisation?: string | null;
  onSubmit: (input: {
    name: string;
    organisation: string | null;
    /** What the typed organisation name turned out to be (New Team). */
    match: OrganisationMatch;
  }) => Promise<TeamResult<unknown>>;
  /** Refresh beside "The team may have been made": checks for a team of `name`, its answer said like a submit's. */
  onRefresh?: (name: string) => Promise<TeamResult<unknown>>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [organisation, setOrganisation] = useState(initial?.organisation ?? '');
  const [busy, setBusy] = useState(false);
  // The account API's error code; teamErrorMessage words it.
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const { host, organisations } = useTeams();
  const checksName = mode === 'create' && !inOrganisation;
  const [match, takenBy] = useOrganisationNameCheck(
    checksName ? (host?.searchOrganisations ?? search) : undefined,
    organisation,
    organisations.filter((o) => o.role === 'admin'),
  );
  const nameId = useId();
  const orgId = useId();
  const titleId = useId();
  const title = mode === 'create' ? 'New Team' : 'Edit Team';
  const unchanged =
    mode === 'edit' &&
    name.trim() === (initial?.name ?? '') &&
    organisation.trim() === (initial?.organisation ?? '');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    const result = await onSubmit({
      name: name.trim(),
      organisation: organisation.trim() || null,
      match,
    });
    if (!result.ok) {
      // A name taken since it was checked: the field says so, and the button asks to join it.
      if (result.organisation) takenBy(result.organisation);
      else setError(result.error);
      setBusy(false);
    }
  }

  async function refresh() {
    if (!onRefresh || checking) return;
    setChecking(true);
    const result = await onRefresh(name.trim());
    if (!result.ok) {
      setError(result.error);
      setChecking(false);
    }
  }

  return (
    <Dialog onClose={onClose} ariaLabel={title} titleId={titleId} size="sm">
      <form onSubmit={(e) => void submit(e)} data-team-form={mode}>
        {/* The dialog hero header (dialog-hero-header.md): the team drawn as people gathered, one welcomed in. */}
        <HeroDialogHeader
          art={teamHeroArt}
          titleId={titleId}
          title={title}
          subtitle={
            mode === 'create'
              ? inOrganisation
                ? `A team in ${inOrganisation}, in every app.`
                : 'One home for your work, in every app.'
              : 'Saved for the whole team, in every app.'
          }
          onClose={onClose}
        />
        <div className="flex flex-col gap-4 px-6 py-4">
          <div>
            <label
              htmlFor={nameId}
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Team name
            </label>
            <input
              id={nameId}
              autoFocus
              required
              maxLength={TEAM_NAME_MAX}
              placeholder="Design"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${TEAM_FIELD} mt-1.5`}
            />
          </div>
          {mode === 'create' && !inOrganisation ? (
            <div>
              <label
                htmlFor={orgId}
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Organisation{' '}
                <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
              </label>
              <input
                id={orgId}
                maxLength={ORGANISATION_MAX}
                placeholder="Northwind Ltd"
                value={organisation}
                onChange={(e) => setOrganisation(e.target.value)}
                aria-describedby={`${orgId}-hint`}
                aria-invalid={match.state === 'taken' || undefined}
                className={`${TEAM_FIELD} mt-1.5`}
              />
              <OrganisationNameHint id={`${orgId}-hint`} match={match} />
            </div>
          ) : null}
          {mode === 'edit' && organisationRow ? (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <div className="min-w-0">
                <p className="m-0 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Organisation
                </p>
                <p className="m-0 mt-0.5 truncate text-sm text-slate-900 dark:text-slate-100">
                  <bdi>{organisationRow.name ?? 'On its own'}</bdi>
                </p>
                {organisationRow.pending ? (
                  <p className="m-0 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Waiting for <bdi>{organisationRow.pending}</bdi> to approve
                  </p>
                ) : null}
              </div>
              <Button variant="secondary" size="sm" onClick={organisationRow.onChange}>
                Change Organisation
              </Button>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {teamErrorMessage(error)}
              {error === TEAM_CREATE_UNCONFIRMED && onRefresh ? (
                <>
                  {' '}
                  <RefreshTeamsButton busy={checking} onClick={() => void refresh()} />
                </>
              ) : null}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!name.trim() || unchanged} busy={busy}>
            {mode === 'create'
              ? busy
                ? 'Creating…'
                : checksName && match.state === 'taken'
                  ? 'Create and Ask to Join'
                  : 'Create Team'
              : busy
                ? 'Saving…'
                : 'Save'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** Under an organisation name: what a new one does, or, for a name already an organisation's, that it exists and the
 *  team asks to join it; for one the person runs, that the team is made in it. Announced politely as it changes. */
export function OrganisationNameHint({ id, match }: { id: string; match: OrganisationMatch }) {
  const words =
    match.state === 'taken'
      ? ORGANISATION_TAKEN_HINT
      : match.state === 'runs'
        ? organisationRunsHint(match.organisation.name)
        : ORGANISATION_HINT;
  return (
    <p
      id={id}
      aria-live="polite"
      data-organisation-match={match.state}
      className={`mt-1 text-xs ${
        match.state === 'taken'
          ? 'font-medium text-amber-800 dark:text-amber-300'
          : 'text-slate-500 dark:text-slate-400'
      }`}
    >
      {words}
      {match.state === 'taken' ? ' Until one approves, the team works on its own.' : null}
    </p>
  );
}
