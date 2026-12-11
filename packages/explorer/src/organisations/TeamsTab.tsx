'use client';

// An organisation's Teams tab (one-explorer.md "An organisation's page"): the directory of its teams, each opened,
// entered or asked to join, and for its admins the row menu and, with Pro on, the Pro switch and "Pro for".

import { useState } from 'react';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import type { OrganisationPage as Page, OrganisationTeam } from '../data/teams';
import { useExplorer } from '../explorer/context';
import { initialsOf } from '../teams/team-details';
import { RowMenu } from '../teams/page/PeopleList';
import { FindField } from '../ui/FindField';
import { LIST_CARD, MUTED } from '../ui/classes';
import { PencilIcon, TeamIcon, TrashIcon } from '../ui/icons';
import { ADMIN_PILL, PILL, SECONDARY_BUTTON, TD, TH } from './styles';

export function TeamsTab({
  page,
  billing,
  onBilling,
  onCoverage,
  onAsk,
  onRename,
  onDelete,
}: {
  page: Page;
  billing: OrganisationBilling | null;
  onBilling: () => void;
  onCoverage: (change: { all: boolean } | { team: string; on: boolean }) => Promise<void>;
  onAsk: (team: OrganisationTeam) => Promise<void>;
  onRename: (team: OrganisationTeam) => void;
  onDelete: (team: OrganisationTeam) => void;
}) {
  const { navigate } = useExplorer();
  const [find, setFind] = useState('');
  const admin = page.organisation.myRole === 'admin';
  const needle = find.trim().toLowerCase();
  const shown = page.teams.filter((t) => !needle || t.name.toLowerCase().includes(needle));
  const pro = new Map(billing?.teams.map((t) => [t.teamId, t]) ?? []);
  const coveredCount = billing?.teams.filter((t) => t.covered).length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FindField
          label="Find a team"
          value={find}
          onChange={setFind}
          className="w-64 max-sm:w-full"
        />
        {billing ? (
          <ProFor allTeams={billing.allTeams} onChange={(all) => void onCoverage({ all })} />
        ) : null}
      </div>
      {page.teams.length === 0 ? (
        <p className={`m-0 text-sm ${MUTED}`}>No teams yet. Make one with New Team.</p>
      ) : (
        <div className={`${LIST_CARD} overflow-x-auto`}>
          <table
            className="w-full min-w-[36rem] border-collapse text-sm"
            data-organisation-teams=""
          >
            <thead className="border-b border-slate-100 dark:border-slate-700/60">
              <tr>
                <th scope="col" className={TH}>
                  Team
                </th>
                <th scope="col" className={`${TH} max-sm:hidden`}>
                  Members
                </th>
                <th scope="col" className={`${TH} max-md:hidden`}>
                  Admins
                </th>
                <th scope="col" className={TH}>
                  You
                </th>
                {billing ? (
                  <th scope="col" className={TH}>
                    Pro
                  </th>
                ) : null}
                <th scope="col" className={TH}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {shown.map((team) => {
                const row = pro.get(team.id);
                return (
                  <tr key={team.id} data-organisation-team={team.id}>
                    <td className={`${TD} font-medium text-slate-900 dark:text-slate-100`}>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden
                          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200"
                        >
                          {initialsOf(team.name)}
                        </span>
                        <bdi className="truncate">{team.name}</bdi>
                      </span>
                    </td>
                    <td className={`${TD} tabular-nums ${MUTED} max-sm:hidden`}>
                      {team.memberCount}
                    </td>
                    <td className={`${TD} ${MUTED} max-md:hidden`}>
                      <bdi>{team.admins.join(', ') || 'None'}</bdi>
                    </td>
                    <td className={TD}>
                      <span className={team.myRole === 'admin' ? ADMIN_PILL : PILL}>
                        <span className="text-optical-line">
                          {team.myRole === 'admin'
                            ? 'Admin'
                            : team.myRole === 'member'
                              ? 'Member'
                              : 'Not in it'}
                        </span>
                      </span>
                    </td>
                    {billing ? (
                      <td className={TD}>
                        {row?.paysItself && !row.covered ? (
                          <span className={PILL}>
                            <span className="text-optical-line">Pays itself</span>
                          </span>
                        ) : (
                          <ProSwitch
                            label={`Pro for ${team.name}`}
                            on={Boolean(row?.covered)}
                            onChange={(on) => void onCoverage({ team: team.id, on })}
                          />
                        )}
                      </td>
                    ) : null}
                    <td className={`${TD} text-right`}>
                      <span className="inline-flex items-center gap-1">
                        <TeamAction
                          team={team}
                          admin={admin}
                          onAsk={onAsk}
                          onOpen={() => navigate({ kind: 'team', id: team.id })}
                        />
                        {admin ? (
                          <RowMenu
                            label={`${team.name} options`}
                            rows={[
                              {
                                label: 'Members',
                                icon: <TeamIcon />,
                                run: () => navigate({ kind: 'team', id: team.id, tab: 'people' }),
                              },
                              {
                                label: 'Rename Team',
                                icon: <PencilIcon />,
                                run: () => onRename(team),
                              },
                              {
                                label: 'Delete Team',
                                icon: <TrashIcon />,
                                run: () => onDelete(team),
                              },
                            ]}
                          />
                        ) : null}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {billing && billing.tier === 'team' ? (
        <p className={`m-0 text-[13px] ${MUTED}`} data-organisation-seats="">
          {billing.seats} Pro {billing.seats === 1 ? 'seat' : 'seats'} across {coveredCount}{' '}
          {coveredCount === 1 ? 'team' : 'teams'}. Someone in several Pro teams counts once.{' '}
          <button
            type="button"
            onClick={onBilling}
            className="cursor-pointer font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
          >
            Billing
          </button>
        </p>
      ) : null}
    </div>
  );
}

/** A team's one action: Open (yours), Enter (an organisation admin not in it), or Ask to Join (a member). */
function TeamAction({
  team,
  admin,
  onAsk,
  onOpen,
}: {
  team: OrganisationTeam;
  admin: boolean;
  onAsk: (team: OrganisationTeam) => Promise<void>;
  onOpen: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (team.myRole || admin)
    return (
      <button type="button" className={SECONDARY_BUTTON} onClick={onOpen}>
        {team.myRole ? 'Open' : 'Enter'}
      </button>
    );
  if (team.requested)
    return (
      <button type="button" className={SECONDARY_BUTTON} disabled>
        Requested
      </button>
    );
  return (
    <button
      type="button"
      className={SECONDARY_BUTTON}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void onAsk(team).finally(() => setBusy(false));
      }}
    >
      Ask to Join
    </button>
  );
}

export function ProFor({
  allTeams,
  onChange,
}: {
  allTeams: boolean;
  onChange: (all: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2 text-[13px]">
      <span className={MUTED} id="organisation-pro-for">
        Pro for
      </span>
      <div
        role="radiogroup"
        aria-labelledby="organisation-pro-for"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
      >
        {[
          { all: true, label: 'All teams' },
          { all: false, label: 'Chosen teams' },
        ].map((choice) => (
          <button
            key={choice.label}
            type="button"
            role="radio"
            aria-checked={allTeams === choice.all}
            onClick={() => allTeams !== choice.all && onChange(choice.all)}
            className={`relative touch-target-y h-8 cursor-pointer rounded-md px-3 font-semibold transition ${
              allTeams === choice.all
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ProSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative touch-target inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
        on ? 'bg-brand-600 dark:bg-brand-500' : 'bg-slate-300 dark:bg-slate-600'
      }`}
    >
      <span
        aria-hidden
        className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-[1.375rem]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}
