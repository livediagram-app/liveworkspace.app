'use client';

// New Team and Edit Team (livediagram's TeamFormModal): a name and an optional organisation. Made, the team opens;
// edited, the card reads it again. A refusal is said under the fields and the dialog stays. The Organisation field's
// name is checked as it is typed (organisations.md "Organisation names are unique"): another organisation's name
// turns Create Team into Create and Ask to Join, one the person runs makes the team in it. Edit Team names the team's
// organisation (and any request waiting) with Change Organisation beside it. New Team outside an organisation asks
// nobody to make one: **Add to Organisation**, off by default, slides the Organisation field in, beside what an
// organisation is; left off, the team stands on its own (organisations.md "What an organisation is").

import { useId, useState, type FormEvent } from 'react';
import {
  TEAM_CREATE_UNCONFIRMED,
  teamErrorMessage,
  type TeamResult,
  type TeamsHost,
} from '../data/teams';
import { Button, Switch } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { teamHeroArt } from '@liveworkspace/ui/dialog-hero-art/team';
import { Dialog, DialogFooter } from '../ui/Dialog';
import { OrganisationIcon, ShieldIcon, SparkleIcon, TeamIcon } from '../ui/icons';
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
import { ExplorerHelp } from '../help-articles';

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
  addToOrganisationFirst = false,
  word = 'team',
}: {
  mode: 'create' | 'edit';
  /** What New Team calls it: the pricing page, which prices spaces, asks for a New Space (subscription.md "The
   *  pricing page"). */
  word?: 'team' | 'space';
  initial?: { name: string; organisation: string | null };
  /** The name check's search, outside the Explorer's teams (the pricing page); inside, the Explorer's own. */
  search?: TeamsHost['searchOrganisations'];
  /** New Team with Add to Organisation already on: the site's Organisations page, whose Create an Organisation asks
   *  for one (liveworkspace/docs/specs/010-site/site.md "Organisations"). While it is on, the dialog is New
   *  Organisation and its button Create Organisation; the switch still turns it off, back to New Team. */
  addToOrganisationFirst?: boolean;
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
    /** New Team with Add to Organisation off: made on its own, no organisation. */
    onItsOwn?: boolean;
  }) => Promise<TeamResult<unknown>>;
  /** Refresh beside "The team may have been made": checks for a team of `name`, its answer said like a submit's. */
  onRefresh?: (name: string) => Promise<TeamResult<unknown>>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [organisation, setOrganisation] = useState(initial?.organisation ?? '');
  // New Team outside an organisation: off by default, so nobody is pushed into making one; on where they asked for one.
  const [addToOrganisation, setAddToOrganisation] = useState(addToOrganisationFirst);
  const [busy, setBusy] = useState(false);
  // The account API's error code; teamErrorMessage words it.
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const { host, organisations } = useTeams();
  const offersOrganisation = mode === 'create' && !inOrganisation;
  const checksName = offersOrganisation && addToOrganisation;
  const [match, takenBy] = useOrganisationNameCheck(
    checksName ? (host?.searchOrganisations ?? search) : undefined,
    organisation,
    organisations.filter((o) => o.role === 'admin'),
  );
  const nameId = useId();
  const orgId = useId();
  const switchId = useId();
  const titleId = useId();
  // Opened from Create an Organisation, it says so while Add to Organisation is on: the person asked for an
  // organisation, and the team named is its first. Turned off, it is New Team again.
  const forOrganisation = offersOrganisation && addToOrganisationFirst && addToOrganisation;
  const Word = word === 'space' ? 'Space' : 'Team';
  const title =
    mode === 'create' ? (forOrganisation ? 'New Organisation' : `New ${Word}`) : `Edit ${Word}`;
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
      organisation: offersOrganisation && !addToOrganisation ? null : organisation.trim() || null,
      match,
      ...(offersOrganisation && !addToOrganisation ? { onItsOwn: true } : {}),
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
                : forOrganisation
                  ? 'Your company’s teams in one place, starting with this one.'
                  : 'One home for your work, in every app.'
              : word === 'space'
                ? 'Everyone in the space sees this name, in every app.'
                : 'Saved for the whole team, in every app.'
          }
          help={<ExplorerHelp article="teams" />}
          onClose={onClose}
        />
        <div className="flex flex-col gap-4 px-6 py-4">
          <div>
            <label
              htmlFor={nameId}
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {Word} Name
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
          {offersOrganisation ? (
            <div
              className={`overflow-hidden rounded-xl ring-1 transition-colors duration-200 ${
                addToOrganisation
                  ? 'bg-brand-50/60 ring-brand-300/70 dark:bg-brand-500/[0.07] dark:ring-brand-500/30'
                  : 'bg-slate-50 ring-slate-200 dark:bg-slate-800/40 dark:ring-slate-700'
              }`}
            >
              <div className="flex items-center gap-3 p-3">
                <span
                  aria-hidden
                  className={`flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
                    addToOrganisation
                      ? 'bg-brand-500 text-white'
                      : 'bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'
                  }`}
                >
                  <OrganisationIcon size={17} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <label
                    htmlFor={switchId}
                    className="cursor-pointer text-sm font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Add to Organisation
                  </label>
                  <span
                    id={`${switchId}-line`}
                    className="text-xs text-slate-500 dark:text-slate-400"
                  >
                    {!addToOrganisation
                      ? `Optional. Left off, the ${word} stands on its own.`
                      : match.state === 'taken' || match.state === 'runs'
                        ? // The name is one that exists: no new organisation is made, so the line no longer says
                          // one is (the hint under the field says which way it goes).
                          inWord(ORGANISATION_EXISTING_LINE, word)
                        : inWord(ORGANISATION_NEW_LINE, word)}
                  </span>
                </span>
                <Switch
                  id={switchId}
                  checked={addToOrganisation}
                  onChange={(next) => {
                    setAddToOrganisation(next);
                    setError(null);
                    if (next) setTimeout(() => document.getElementById(orgId)?.focus(), 180);
                  }}
                  describedBy={`${switchId}-line`}
                />
              </div>
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  addToOrganisation ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
                inert={!addToOrganisation || undefined}
              >
                <div className="min-h-0">
                  <div className="border-t border-brand-200/70 px-3 pb-3 pt-3 dark:border-brand-500/20">
                    <label
                      htmlFor={orgId}
                      className="text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Organisation Name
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
                    <OrganisationNameHint id={`${orgId}-hint`} match={match} word={word} />
                  </div>
                </div>
              </div>
              <OrganisationExplainer open={addToOrganisation} word={word} />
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
          <Button
            type="submit"
            size="sm"
            disabled={
              !name.trim() ||
              unchanged ||
              (offersOrganisation && addToOrganisation && !organisation.trim())
            }
            busy={busy}
          >
            {mode === 'create'
              ? busy
                ? 'Creating…'
                : checksName && match.state === 'taken'
                  ? 'Create and Ask to Join'
                  : forOrganisation
                    ? 'Create Organisation'
                    : `Create ${Word}`
              : busy
                ? 'Saving…'
                : 'Save'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** This dialog's lines in the word it was opened with: they are written for a team. */
const inWord = (line: string, word: 'team' | 'space'): string =>
  word === 'space' ? line.replaceAll('team', 'space') : line;

const ORGANISATION_POINTS = [
  {
    icon: TeamIcon,
    title: 'Every team in one place',
    body: 'A company’s teams side by side, with a directory people can ask to join from.',
  },
  {
    icon: ShieldIcon,
    title: 'Admins run it all',
    body: 'Its admins make teams, see everyone in them and step into any team.',
  },
  {
    icon: SparkleIcon,
    title: 'One bill for Pro',
    body: 'Pay for Pro once, for the teams you choose.',
  },
] as const;

/** What an organisation is, under Add to Organisation: three points, drawn in brand when it is on. */
function OrganisationExplainer({ open, word }: { open: boolean; word: 'team' | 'space' }) {
  return (
    <div
      className={`border-t px-3 pb-3 pt-2.5 transition-colors duration-200 ${
        open
          ? 'border-brand-200/70 dark:border-brand-500/20'
          : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <p className="m-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        What’s an organisation?
      </p>
      <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
        {ORGANISATION_POINTS.map(({ icon: Icon, title, body }, i) => (
          <li
            key={title}
            className="flex items-start gap-2.5"
            style={{ transitionDelay: open ? `${i * 60}ms` : '0ms' }}
          >
            <span
              aria-hidden
              className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md transition-colors duration-200 ${
                open
                  ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300'
                  : 'bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'
              }`}
            >
              <Icon size={13} />
            </span>
            <span className="min-w-0 text-xs leading-[17px] text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {inWord(title, word)}.
              </span>{' '}
              {inWord(body, word)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The Add to Organisation switch's line, on: a new organisation, or one the name typed already belongs to. */
export const ORGANISATION_NEW_LINE = 'A new organisation, run by you, with this team in it.';
export const ORGANISATION_EXISTING_LINE = 'This team, in the organisation named below.';

/** Under an organisation name: what a new one does, or, for a name already an organisation's, that it exists and the
 *  team asks to join it; for one the person runs, that the team is made in it. Announced politely as it changes. */
export function OrganisationNameHint({
  id,
  match,
  word = 'team',
}: {
  id: string;
  match: OrganisationMatch;
  word?: 'team' | 'space';
}) {
  const words =
    match.state === 'taken'
      ? inWord(ORGANISATION_TAKEN_HINT, word)
      : match.state === 'runs'
        ? // The organisation's own name is left as it is.
          inWord(organisationRunsHint('{name}'), word).replace(
            '{name}',
            () => match.organisation.name,
          )
        : inWord(ORGANISATION_HINT, word);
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
      {match.state === 'taken' ? ` Until one approves, the ${word} works on its own.` : null}
    </p>
  );
}
