'use client';

// An organisation's Audit Log tab (its admins'): the team audit log read under the organisation's id
// (team-audit-log.md), its people offered as the Person filter, with the same toolbar as a team's: Help (the same
// article) and Export CSV at the tab bar's right end from `lg`. The log loads in its own chunk.

import { lazy, Suspense } from 'react';
import type { OrganisationPage as Page, OrganisationPerson, TeamMember } from '../data/teams';
import { auditHelpOf } from '../explorer/audit/help';
import { useExplorer } from '../explorer/context';

const AuditLog = lazy(() =>
  import('../explorer/audit/AuditLog').then((m) => ({ default: m.AuditLog })),
);

/** Someone in the organisation as the Audit Log's person filter reads a team's member. */
function personAsMember(person: OrganisationPerson): TeamMember {
  return {
    id: person.userId,
    userId: person.userId,
    email: person.email,
    name: person.name,
    role: person.role,
    status: 'joined',
  };
}

export function AuditTab({ page }: { page: Page }) {
  const { organisation } = page;
  const { helpHref, view } = useExplorer();
  return (
    <Suspense fallback={null}>
      <AuditLog
        key={`audit-${organisation.id}`}
        teamId={organisation.id}
        teamName={organisation.name}
        members={page.people.map(personAsMember)}
        helpHref={auditHelpOf(helpHref?.(view))}
      />
    </Suspense>
  );
}
