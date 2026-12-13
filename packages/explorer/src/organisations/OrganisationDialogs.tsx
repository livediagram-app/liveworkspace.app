'use client';

// An organisation's page's dialogs (one-explorer.md "An organisation's page"): Invite People (to one of its teams),
// Rename Organisation, Add a Team (a team you run elsewhere moves in) and Merge Organisation (an organisation
// you also run is absorbed: its teams, admins and billing). Each says a refusal under its fields and stays open.

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { billingErrorMessage, proOn, useBilling } from '@liveworkspace/subscription-ui';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { settingsHeroArt } from '@liveworkspace/ui/dialog-hero-art/settings';
import { organisationHeroArt } from '@liveworkspace/ui/dialog-hero-art/organisation';
import { teamInviteHeroArt } from '@liveworkspace/ui/dialog-hero-art/team-invite';
import { moveToFolderHeroArt } from '@liveworkspace/ui/dialog-hero-art/move-to-folder';
import {
  teamErrorMessage,
  type MyTeams,
  type OrganisationPage,
  type TeamRole,
} from '../data/teams';
import { useTeams } from '../teams/context';
import { LazyOrganisationPicture } from '../teams/lazy-team-logo';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  InboxIcon,
  OrganisationIcon,
  ShieldIcon,
  SparkleIcon,
  TeamIcon,
} from '../ui/icons';
import { TEAM_FIELD } from '../teams/TeamFormDialog';
import { ORGANISATION_MAX } from '../teams/rules';
import { Dialog, DialogFooter } from '../ui/Dialog';
import { useToast } from '../ui/Toasts';

const LABEL = 'text-xs font-medium text-slate-700 dark:text-slate-300';

/** A small dialog with the hero header, its fields, a refusal under them, and Cancel beside its one action. */
export function FormDialog({
  art,
  title,
  subtitle,
  submit,
  busy,
  disabled,
  error,
  onClose,
  onSubmit,
  children,
}: {
  /** The hero header's drawing (dialog-hero-header.md). */
  art: HeroArt;
  title: string;
  subtitle: string;
  submit: string;
  busy: boolean;
  disabled?: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Dialog onClose={onClose} ariaLabel={title} titleId={titleId} size="sm">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!busy && !disabled) onSubmit();
        }}
      >
        <HeroDialogHeader
          art={art}
          titleId={titleId}
          title={title}
          subtitle={subtitle}
          onClose={onClose}
        />
        <div className="flex flex-col gap-4 px-6 py-4">
          {children}
          {error ? (
            <p role="alert" className="m-0 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={disabled} busy={busy}>
            {submit}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

/** Invite People from the organisation's header: someone to one of its teams, with a role. */
export function InvitePeopleDialog({
  page,
  onClose,
  onSent,
  onImport,
}: {
  page: OrganisationPage;
  onClose: () => void;
  onSent: () => void;
  /** "Inviting a lot of people? Import From CSV": Import From CSV in this dialog's place. */
  onImport?: () => void;
}) {
  const { host } = useTeams();
  const toast = useToast();
  const [teamId, setTeamId] = useState(page.teams[0]?.id ?? '');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamRole>('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const teamField = useId();
  const emailField = useId();
  const roleField = useId();
  const send = async () => {
    if (!host) return;
    setBusy(true);
    setError(null);
    const result = await host.invite(teamId, { email: email.trim(), role });
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    const team = page.teams.find((t) => t.id === teamId)?.name ?? 'the team';
    toast.show(`Invited ${email.trim()} to ${team}.`, { tone: 'success' });
    onSent();
    onClose();
  };
  return (
    <FormDialog
      art={teamInviteHeroArt}
      title="Invite People"
      subtitle={`To a team in ${page.organisation.name}.`}
      submit={busy ? 'Inviting…' : 'Invite'}
      busy={busy}
      disabled={!teamId || !email.trim()}
      error={error}
      onClose={onClose}
      onSubmit={() => void send()}
    >
      <div>
        <label htmlFor={teamField} className={LABEL}>
          Team
        </label>
        <select
          id={teamField}
          value={teamId}
          onChange={(e) => setTeamId(e.target.value)}
          className={`${TEAM_FIELD} mt-1.5`}
        >
          {page.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={emailField} className={LABEL}>
          Email
        </label>
        <input
          id={emailField}
          type="email"
          autoFocus
          required
          placeholder="name@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${TEAM_FIELD} mt-1.5`}
        />
      </div>
      <div>
        <label htmlFor={roleField} className={LABEL}>
          Role
        </label>
        <select
          id={roleField}
          value={role}
          onChange={(e) => setRole(e.target.value as TeamRole)}
          className={`${TEAM_FIELD} mt-1.5`}
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      {onImport ? (
        <p className="m-0 text-[12.5px] text-slate-500 dark:text-slate-400">
          Inviting a lot of people?{' '}
          <button
            type="button"
            onClick={onImport}
            className="cursor-pointer rounded font-semibold text-brand-700 underline decoration-brand-700/35 underline-offset-[3px] hover:decoration-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:decoration-brand-300/35"
          >
            Import From CSV
          </button>
        </p>
      ) : null}
    </FormDialog>
  );
}

export function RenameOrganisationDialog({
  organisation,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const { host } = useTeams();
  const [name, setName] = useState(organisation.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useId();
  const save = async () => {
    if (!host?.renameOrganisation) return;
    setBusy(true);
    setError(null);
    const result = await host.renameOrganisation(organisation.id, name.trim());
    setBusy(false);
    // Names are unique (organisations.md): another's is refused here, with nothing to join.
    if (!result.ok && result.error === 'organisation_name_taken')
      return setError('Another organisation has that name. Choose a different one.');
    if (!result.ok) return setError(teamErrorMessage(result.error));
    onDone();
    onClose();
  };
  return (
    <FormDialog
      art={settingsHeroArt}
      title="Rename Organisation"
      subtitle="Every team in it shows the new name, in every app."
      submit={busy ? 'Saving…' : 'Save'}
      busy={busy}
      disabled={!name.trim() || name.trim() === organisation.name}
      error={error}
      onClose={onClose}
      onSubmit={() => void save()}
    >
      <div>
        <label htmlFor={field} className={LABEL}>
          Organisation name
        </label>
        <input
          id={field}
          autoFocus
          required
          maxLength={ORGANISATION_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${TEAM_FIELD} mt-1.5`}
        />
      </div>
    </FormDialog>
  );
}

/** The teams the person runs (by their own membership) outside this organisation: the ones Add a Team can move. */
export function teamsToBringIn(
  myTeams: MyTeams | null,
  organisationId: string,
  page: OrganisationPage,
): { id: string; name: string }[] {
  const inIt = new Set(page.teams.map((t) => t.id));
  return (myTeams?.teams ?? []).filter(
    (t) => t.role === 'admin' && !inIt.has(t.id) && t.organisationId !== organisationId,
  );
}

/** A team you run in another organisation moves in: at once when you run both, else its admins' request waits. */
export function AddTeamDialog({
  organisation,
  page,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string };
  page: OrganisationPage;
  onClose: () => void;
  onDone: () => void;
}) {
  const { host, myTeams } = useTeams();
  const toast = useToast();
  const choices = teamsToBringIn(myTeams, organisation.id, page);
  const [teamId, setTeamId] = useState(choices[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useId();
  const add = async () => {
    if (!host?.requestForOrganisation) return;
    setBusy(true);
    setError(null);
    // An admin of both moves it at once; a team's admin who doesn't run the organisation asks its admins.
    const result = await host.requestForOrganisation(organisation.id, 'add_team', teamId);
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    const name = choices.find((t) => t.id === teamId)?.name ?? 'The team';
    toast.show(
      result.value.added
        ? `${name} is in ${organisation.name} now.`
        : `Asked for ${name} to join ${organisation.name}. Its admins will answer.`,
      { tone: 'success' },
    );
    onDone();
    onClose();
  };
  return (
    <FormDialog
      art={moveToFolderHeroArt}
      title="Add a Team"
      subtitle="A team you run moves in, people and work included. Admins here approve it."
      submit={busy ? 'Adding…' : 'Add Team'}
      busy={busy}
      disabled={!teamId}
      error={error}
      onClose={onClose}
      onSubmit={() => void add()}
    >
      {choices.length === 0 ? (
        <p className="m-0 text-[13px] text-slate-500 dark:text-slate-400">
          You’re in no team outside this organisation.
        </p>
      ) : (
        <div>
          <label htmlFor={field} className={LABEL}>
            Team
          </label>
          <select
            id={field}
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            className={`${TEAM_FIELD} mt-1.5`}
          >
            {choices.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </FormDialog>
  );
}

/** Another organisation you run is absorbed into this one: its teams, admins, requests and billing move. Refused
 *  while both pay, so nobody pays twice. */
export function MergeDialog({
  organisation,
  onClose,
  onDone,
}: {
  organisation: { id: string; name: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const { host, organisations } = useTeams();
  const billing = useBilling();
  const toast = useToast();
  const choices = organisations.filter((o) => o.role === 'admin' && o.id !== organisation.id);
  const [from, setFrom] = useState(choices[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useId();
  const merge = async () => {
    if (!host?.mergeOrganisations) return;
    setBusy(true);
    setError(null);
    // Billing first, where Pro is on: checked, then moved, so the teams never move without what pays for them.
    const pays = proOn() ? billing?.organisations : undefined;
    if (pays) {
      try {
        await pays.organisationMerge(from, organisation.id, true);
        await pays.organisationMerge(from, organisation.id);
      } catch (failure) {
        setBusy(false);
        return setError(billingErrorMessage(failure));
      }
    }
    const result = await host.mergeOrganisations(organisation.id, from);
    setBusy(false);
    if (!result.ok) return setError(teamErrorMessage(result.error));
    const name = choices.find((o) => o.id === from)?.name ?? 'The organisation';
    toast.show(`${name} is part of ${organisation.name} now.`, { tone: 'success' });
    onDone();
    onClose();
  };
  const fromName = choices.find((o) => o.id === from)?.name ?? '';
  const none = choices.length === 0;
  return (
    <FormDialog
      art={organisationHeroArt}
      title="Merge Organisations"
      subtitle={`Bring another organisation you run into ${organisation.name}.`}
      submit={none ? 'Close' : busy ? 'Merging…' : 'Merge'}
      busy={busy}
      disabled={!none && !from}
      error={error}
      onClose={onClose}
      onSubmit={() => (none ? onClose() : void merge())}
    >
      {none ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-50 px-4 py-6 text-center ring-1 ring-slate-200 dark:bg-slate-800/40 dark:ring-slate-700">
          <span
            aria-hidden
            className="flex size-11 items-center justify-center rounded-xl bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700"
          >
            <OrganisationIcon size={20} />
          </span>
          <p className="m-0 text-sm font-semibold text-slate-900 dark:text-slate-100">
            You don’t run another organisation
          </p>
          <p className="m-0 max-w-xs text-xs leading-[17px] text-slate-500 dark:text-slate-400">
            Merging needs an admin of both. Ask the other organisation’s admins to make you one,
            then come back here.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-stretch gap-2 max-sm:flex-col">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-800/40 dark:ring-slate-700">
              <label htmlFor={field} className={LABEL}>
                Merge
              </label>
              <div className="relative">
                <select
                  id={field}
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className={`${TEAM_FIELD} cursor-pointer appearance-none truncate pr-8 font-medium`}
                >
                  {choices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <ChevronDownIcon size={14} />
                </span>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Closes after</span>
            </div>
            <span
              aria-hidden
              className="flex shrink-0 items-center justify-center text-brand-600 max-sm:rotate-90 dark:text-brand-300"
            >
              <ArrowRightIcon size={18} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl bg-brand-50/70 p-3 ring-1 ring-brand-200 dark:bg-brand-500/[0.08] dark:ring-brand-500/30">
              <span className={LABEL}>Into</span>
              <span className="flex h-[38px] min-w-0 items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <LazyOrganisationPicture
                  organisationId={organisation.id}
                  size={20}
                  fallback={<OrganisationIcon size={15} />}
                />
                <bdi className="truncate">{organisation.name}</bdi>
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Keeps its name</span>
            </div>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {[
              { icon: TeamIcon, words: 'Every team moves, with its people and files.' },
              { icon: ShieldIcon, words: 'Its admins become admins here.' },
              { icon: InboxIcon, words: 'Requests waiting move across.' },
              {
                icon: SparkleIcon,
                words: 'Its billing moves too. Both can’t pay for Pro: cancel one first.',
              },
            ].map(({ icon: Icon, words }) => (
              <li
                key={words}
                className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300"
              >
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                >
                  <Icon size={13} />
                </span>
                {words}
              </li>
            ))}
          </ul>
          <p className="m-0 text-xs text-slate-500 dark:text-slate-400">
            <bdi className="font-semibold">{fromName}</bdi> then closes, and this can’t be undone.
          </p>
        </>
      )}
    </FormDialog>
  );
}
