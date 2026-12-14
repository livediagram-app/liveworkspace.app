'use client';

// An organisation's People tab (its admins'): everyone in it with their teams, and Make Admin / Remove Admin, never
// the last admin.

import { useId, useState } from 'react';
import { ResponsivePopover, Tooltip } from '@liveworkspace/ui';
import type { OrganisationPage as Page, OrganisationPerson } from '../data/teams';
import { FindField } from '../ui/FindField';
import { MUTED } from '../ui/classes';
import { UploadIcon } from '../ui/icons';
import { SECONDARY_BUTTON } from './styles';
import { OrgList, OrgRow, StatusPill, Tile } from './org-list';

export function PeopleTab({
  page,
  onAdmin,
  onImport,
}: {
  page: Page;
  onAdmin: (person: OrganisationPerson, admin: boolean) => Promise<void>;
  /** Import From CSV (organisations.md "Importing people from a CSV"): its admins', who alone see this tab. */
  onImport?: () => void;
}) {
  const [find, setFind] = useState('');
  const needle = find.trim().toLowerCase();
  const admins = page.people.filter((p) => p.role === 'admin').length;
  const domains = page.organisation.domains ?? [];
  const shown = page.people.filter(
    (p) =>
      !needle ||
      (p.name ?? '').toLowerCase().includes(needle) ||
      (p.email ?? '').toLowerCase().includes(needle),
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <FindField
          label="Find a person"
          value={find}
          onChange={setFind}
          className="w-64 max-sm:min-w-0 max-sm:flex-1"
        />
        {onImport ? (
          <button
            type="button"
            className={`${SECONDARY_BUTTON} shrink-0`}
            onClick={onImport}
            data-import-people-open=""
          >
            <UploadIcon size={14} />
            Import From CSV
          </button>
        ) : null}
      </div>
      <OrgList
        label="People"
        data-organisation-people=""
        summary={
          <>
            {page.people.length} {page.people.length === 1 ? 'person' : 'people'} · {admins}{' '}
            {admins === 1 ? 'admin' : 'admins'}
            {needle ? ` · ${shown.length} shown` : ''}
          </>
        }
      >
        {shown.map((person) => {
          const isAdmin = person.role === 'admin';
          const name = person.name || person.email || 'Someone';
          // Restrict Members: someone already in whose address is off the domains stays, marked.
          const outside = !onDomains(person.email, domains);
          return (
            <OrgRow
              key={person.userId}
              data-organisation-person={person.userId}
              tile={<Tile name={name} colourKey={person.userId} round />}
              title={<bdi>{name}</bdi>}
              facts={
                <>
                  {person.name && person.email ? <bdi>{person.email}</bdi> : null}
                  {outside ? (
                    <span
                      data-organisation-person-outside=""
                      className="ml-2 font-medium text-amber-700 dark:text-amber-300"
                    >
                      Outside your domains
                    </span>
                  ) : null}
                </>
              }
              chips={<PersonTeams person={person} />}
              status={
                <StatusPill tone={isAdmin ? 'admin' : 'neutral'}>
                  {isAdmin ? 'Admin' : 'Member'}
                </StatusPill>
              }
              actions={
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  // The organisation keeps an admin: the last can't step down.
                  disabled={isAdmin && admins <= 1}
                  onClick={() => void onAdmin(person, !isAdmin)}
                >
                  {isAdmin ? 'Remove Admin' : 'Make Admin'}
                </button>
              }
            />
          );
        })}
      </OrgList>
    </div>
  );
}

/** Teams shown in the cell before the rest fold into "+N" (design for large data: a person in 10+ teams). */
const TEAMS_SHOWN = 2;

const TEAM_CHIP =
  'inline-flex h-6 min-w-0 max-w-[11rem] items-center rounded-md bg-slate-100 px-2 text-xs font-medium text-slate-700 dark:bg-slate-700/60 dark:text-slate-200';

/** A person's teams: the first two as chips, the rest behind "+N", which lists them all. */
function PersonTeams({ person }: { person: OrganisationPerson }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const { teams } = person;
  if (teams.length === 0) return <span className={`text-xs ${MUTED}`}>No team</span>;
  const shown = teams.slice(0, TEAMS_SHOWN);
  const more = teams.length - shown.length;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {shown.map((t) => (
        <Tooltip key={t.id} label={t.name}>
          <span className={TEAM_CHIP}>
            <bdi className="truncate">{t.name}</bdi>
          </span>
        </Tooltip>
      ))}
      {more > 0 ? (
        <>
          <button
            ref={setAnchor}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={`All ${teams.length} teams for ${person.name || person.email || 'this person'}`}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-6 shrink-0 cursor-pointer items-center rounded-md px-2 text-xs font-semibold tabular-nums text-brand-700 ring-1 ring-brand-200 transition duration-micro hover:bg-brand-50 dark:text-brand-300 dark:ring-brand-400/30 dark:hover:bg-brand-500/10"
          >
            +{more}
          </button>
          <ResponsivePopover
            open={open}
            onClose={() => setOpen(false)}
            anchor={anchor}
            titleId={titleId}
            width={280}
          >
            <p
              id={titleId}
              className="m-0 mb-2 text-[13px] font-semibold text-slate-900 dark:text-slate-100"
            >
              {teams.length} Teams
            </p>
            <ul className="m-0 flex max-h-72 list-none flex-col gap-0.5 overflow-y-auto p-0">
              {teams.map((t) => (
                <li
                  key={t.id}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] text-slate-800 dark:text-slate-200"
                >
                  <bdi className="truncate">{t.name}</bdi>
                  <span className={`shrink-0 text-xs ${MUTED}`}>
                    {t.role === 'admin' ? 'Admin' : 'Member'}
                  </span>
                </li>
              ))}
            </ul>
          </ResponsivePopover>
        </>
      ) : null}
    </span>
  );
}

/** Whether an address is on one of the organisation's domains (none set: every address is). */
function onDomains(email: string | null, domains: readonly string[]): boolean {
  if (domains.length === 0) return true;
  const at = email?.lastIndexOf('@') ?? -1;
  return at > 0 && domains.includes(email!.slice(at + 1).toLowerCase());
}
