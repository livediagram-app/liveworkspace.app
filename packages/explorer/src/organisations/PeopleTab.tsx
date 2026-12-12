'use client';

// An organisation's People tab (its admins'): everyone in it with their teams, and Make Admin / Remove Admin, never
// the last admin.

import { useState } from 'react';
import type { OrganisationPage as Page, OrganisationPerson } from '../data/teams';
import { FindField } from '../ui/FindField';
import { LIST_CARD, MUTED } from '../ui/classes';
import { ADMIN_PILL, PILL, SECONDARY_BUTTON, TD, TH } from './styles';

export function PeopleTab({
  page,
  onAdmin,
}: {
  page: Page;
  onAdmin: (person: OrganisationPerson, admin: boolean) => Promise<void>;
}) {
  const [find, setFind] = useState('');
  const needle = find.trim().toLowerCase();
  const admins = page.people.filter((p) => p.role === 'admin').length;
  const shown = page.people.filter(
    (p) =>
      !needle ||
      (p.name ?? '').toLowerCase().includes(needle) ||
      (p.email ?? '').toLowerCase().includes(needle),
  );
  return (
    <div className="flex flex-col gap-4">
      <FindField
        label="Find a person"
        value={find}
        onChange={setFind}
        className="w-64 max-sm:w-full"
      />
      <div className={`${LIST_CARD} relative overflow-x-auto`}>
        <table
          className="w-full min-w-[32rem] border-collapse max-sm:min-w-0 text-sm"
          data-organisation-people=""
        >
          <thead className="border-b border-slate-100 dark:border-slate-700/60">
            <tr>
              <th scope="col" className={TH}>
                Person
              </th>
              <th scope="col" className={`${TH} max-sm:hidden`}>
                Teams
              </th>
              <th scope="col" className={TH}>
                Role
              </th>
              <th scope="col" className={TH}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {shown.map((person) => {
              const isAdmin = person.role === 'admin';
              return (
                <tr key={person.userId} data-organisation-person={person.userId}>
                  <td className={TD}>
                    <span className="flex min-w-0 flex-col">
                      <bdi className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {person.name || person.email || 'Someone'}
                      </bdi>
                      {person.name && person.email ? (
                        <span className={`truncate text-xs ${MUTED}`}>{person.email}</span>
                      ) : null}
                    </span>
                  </td>
                  <td className={`${TD} ${MUTED} max-sm:hidden`}>
                    <bdi>{person.teams.map((t) => t.name).join(', ') || 'No team'}</bdi>
                  </td>
                  <td className={TD}>
                    <span className={isAdmin ? ADMIN_PILL : PILL}>
                      <span className="text-optical-line">{isAdmin ? 'Admin' : 'Member'}</span>
                    </span>
                  </td>
                  <td className={`${TD} text-right`}>
                    <button
                      type="button"
                      className={SECONDARY_BUTTON}
                      // The organisation keeps an admin: the last can't step down.
                      disabled={isAdmin && admins <= 1}
                      onClick={() => void onAdmin(person, !isAdmin)}
                    >
                      {isAdmin ? 'Remove Admin' : 'Make Admin'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
