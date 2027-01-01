'use client';

// Who is in the spaces the person is in, for an editor (liveworkspace/docs/specs/003-accounts/own-space.md): an item says
// which space it is in, never who else is there, and whether anyone is decides what the editor shares and what it calls
// private. Accounts' list, asked for once the item is open and the page is idle, and again when the person comes back
// after a while; until it answers, their own space is theirs alone and any other is shared.

import { useEffect } from 'react';
import { saySpaces } from '@liveworkspace/ui/own-space';
import { spacesHereOf } from '@liveworkspace/explorer/spaces-here';
import { useReturnToTab } from '@liveworkspace/explorer/return-to-tab';
import { bearerSettingsRequest, type SettingsRequest } from '@liveworkspace/settings-ui/request';
import { workbench } from '../../bindings';
import { prefetchWhenIdle } from '../../lib/idle-prefetch';

// One door for the page, made when it is first used.
let door: SettingsRequest | null = null;
export const accountDoor = (): SettingsRequest =>
  (door ??= bearerSettingsRequest({
    baseUrl: '/api/workspace/account',
    token: () => workbench.api.currentBearer(),
  }));

type ListAnswer = Parameters<typeof spacesHereOf>[0];

const REREAD_MS = 5 * 60_000;
let reading: Promise<void> | null = null;

function readSpaces(): Promise<void> {
  // The door answers every failure rather than throwing, and a failed read leaves what was known.
  return (reading ??= accountDoor()<ListAnswer>('/teams')
    .then((answer) => {
      if (answer.ok && Array.isArray(answer.data.teams)) saySpaces(spacesHereOf(answer.data));
    })
    .finally(() => {
      reading = null;
    }));
}

/** Reads the list for as long as `wanted`: the person is signed in and in the open item's space. */
export function useSpacesRead(wanted: boolean): void {
  useEffect(() => (wanted ? prefetchWhenIdle([readSpaces]) : undefined), [wanted]);
  useReturnToTab(() => void readSpaces(), REREAD_MS, wanted);
}
