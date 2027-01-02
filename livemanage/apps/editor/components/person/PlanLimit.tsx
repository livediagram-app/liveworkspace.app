'use client';

// A Free limit that was met, with what whoever is looking can do about it. The server decides it was.
import { personScope, teamScope, type LimitKey } from '@liveworkspace/subscription';
import { LimitNotice, useOwnerView } from '@liveworkspace/subscription-ui';
import { usePersonPage } from './context';

const intoView = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'nearest' });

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
    // It may be met from a button a long way under it.
    <div ref={intoView}>
      <LimitNotice
        limitKey={limitKey}
        used={used}
        owner={owner}
        {...(limit === undefined ? {} : { limit })}
      />
    </div>
  );
}
