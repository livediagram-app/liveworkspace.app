'use client';

// Settings › Profile › Default Space (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default space"): where a
// new file goes in every app when nothing says where. Picked is saved, and a pick that couldn't be is put back, saying why.

import { useState } from 'react';
import { Callout } from '@liveworkspace/ui/callout';
import { SpaceChoices } from '@liveworkspace/ui/space-choices';
import {
  defaultChoice,
  PERSONAL_SPACE,
  spaceChoices,
  type ListedSpaces,
} from '@liveworkspace/ui/space-choice';
import { ErrorNote } from '../account-ui';
import { accountErrorMessage } from '../errors';
import { useAccountPanelsHost } from '../host';
import { useAccountData } from '../useAccountData';

export function DefaultSpacePanel() {
  const { request } = useAccountPanelsHost();
  const [load, read] = useAccountData<ListedSpaces>('/teams');
  // The pick being saved, shown at once.
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (load.state === 'loading')
    return (
      <div
        aria-busy
        className="h-28 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800/70"
      />
    );
  // An answer with no list of spaces is no answer.
  if (load.state === 'error' || !Array.isArray(load.data.teams))
    return (
      <ErrorNote action={{ label: 'Try Again', onSelect: () => void read() }}>
        Your spaces couldn’t be loaded. New files keep going where they did.
      </ErrorNote>
    );
  const list = load.data;
  const pick = async (id: string) => {
    setSaving(id);
    setError(null);
    const result = await request('/default-space', 'PUT', {
      spaceId: id === PERSONAL_SPACE ? null : id,
    });
    if (!result.ok) setError(accountErrorMessage(result.error, result.status));
    await read();
    setSaving(null);
  };
  const asked = list.defaultSpace?.ask === true;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        New files, templates, kits and copies go here in every app when you don’t choose a place,
        and so does what your API tokens, the CLI and your AI assistants make. A default folder
        still wins.
      </p>
      {asked ? (
        <Callout tone="warning" role="status">
          You’re no longer in the space new files went to. Choose another.
        </Callout>
      ) : null}
      {/* Seen as well as heard: the help pages send people to it by name. */}
      <p aria-hidden className="text-sm font-medium text-slate-900 dark:text-slate-100">
        Default Space
      </p>
      <SpaceChoices
        label="Default Space"
        choices={spaceChoices(list)}
        value={saving ?? (asked ? null : defaultChoice(list))}
        onChange={(id) => void pick(id)}
        disabled={saving !== null}
      />
      {error ? (
        <Callout tone="error" role="alert">
          {error}
        </Callout>
      ) : null}
    </div>
  );
}
