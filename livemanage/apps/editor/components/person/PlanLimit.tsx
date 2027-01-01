'use client';

// A Free limit that was met, with what whoever is looking can do about it. The server decides it was.
import { personScope, teamScope, type LimitKey } from '@liveworkspace/subscription';
import { LimitNotice, useOwnerView } from '@liveworkspace/subscription-ui';
import { usePersonPage } from './context';

export function PlanLimit({
  limitKey,
  used,
  limit,
}: {
  limitKey: LimitKey;
  used: number;
  limit?: number;
}) {
  const { person } = usePersonPage();
  const owner = useOwnerView(
    person.teamId ? teamScope(person.teamId) : personScope(person.ownerId),
  );
  return (
    <LimitNotice
      limitKey={limitKey}
      used={used}
      owner={owner}
      {...(limit === undefined ? {} : { limit })}
    />
  );
}
