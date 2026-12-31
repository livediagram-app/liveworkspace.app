'use client';

// The person's space took a name when it became an ordinary space (liveworkspace/docs/specs/003-accounts/own-space.md "Its
// name"): said once, over whatever the Explorer opens on, until they close it. Its own chunk, since it is drawn once.

import { useState } from 'react';
import { Callout } from '@liveworkspace/ui/callout';
import { MY_WORK_NAME, useSpacesHere } from '@liveworkspace/ui/own-space';
import { askTeamPage } from '../teams/change-organisation-ask';
import { useTeams } from '../teams/context';
import { useExplorer } from './context';

export function OwnSpaceNameNotice() {
  const { navigate } = useExplorer();
  const { host } = useTeams();
  const { own } = useSpacesHere();
  const [closed, setClosed] = useState(false);
  if (closed || !own) return null;
  // Gone at once: one accounts couldn't be told of shows again on the next visit.
  const close = () => {
    setClosed(true);
    void host?.ownSpaceNameSeen?.();
  };
  return (
    <div className="mb-5" data-own-space-name="">
      <Callout
        tone="info"
        size="md"
        role="status"
        action={
          own.role === 'admin'
            ? {
                label: 'Rename Space',
                onSelect: () => {
                  close();
                  askTeamPage(own.id, 'edit');
                  navigate({ kind: 'all' });
                },
              }
            : undefined
        }
        onClose={close}
      >
        {MY_WORK_NAME} is now called{' '}
        <b>
          <bdi>{own.name}</bdi>
        </b>
        . Nothing in it has changed, and nobody new can see it.
      </Callout>
    </div>
  );
}
