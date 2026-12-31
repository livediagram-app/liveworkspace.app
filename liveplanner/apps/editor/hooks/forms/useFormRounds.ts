'use client';

// Starting and renaming a form's survey rounds (docs/specs/030-forms/forms.md "Survey rounds"), an Editor's: the api
// starts the round, so a response sent meanwhile is in exactly one, and what it answers is put on this page's form at
// once (the room brings it to everyone else). Undefined where neither can be done: no Editor, no form link yet, or a
// plan kept only in this browser.
import { useMemo } from 'react';
import type { FormRoundResponse } from '@liveplanner/api-schema';
import { keepRounds, type FormDefinition } from '@liveplanner/forms';
import { ApiError } from '@/lib/api-client';
import { apiRenameFormRound, apiStartFormRound } from '@/lib/api/forms';
import { track } from '@/lib/telemetry';
import { untilSaved } from './useFormLink';

export type FormRounds = {
  /** Starts the round after round `after`: null once it has, else why not. */
  start: (after: number, name: string) => Promise<string | null>;
  rename: (round: number, name: string) => Promise<string | null>;
};

const FAILED = 'That didn’t work. Check your connection and try again.';
const ERRORS: Readonly<Record<string, string>> = {
  round_changed: 'Someone else has just started a round. Close this to see it.',
  round_name_taken: 'This form already has a round with that name.',
  rounds_full: 'This form has as many rounds as it can hold.',
  form_not_published: 'This form has no link now. Publish it again to start a round.',
};

export function useFormRounds({
  projectId,
  tabId,
  ownerId,
  share,
  canEdit,
  published,
  changeFormQuietly,
}: {
  // Null for a plan kept only in this browser.
  projectId: string | null;
  tabId: string;
  ownerId: string;
  share: string | null;
  canEdit: boolean;
  published: boolean;
  changeFormQuietly: (change: (form: FormDefinition) => FormDefinition) => void;
}): FormRounds | undefined {
  return useMemo(() => {
    if (!projectId || !canEdit || !published) return undefined;
    const run = async (call: () => Promise<FormRoundResponse>): Promise<string | null> => {
      try {
        const { form } = await call();
        changeFormQuietly((mine) => {
          const next = keepRounds(form, mine);
          // The room may have brought it first: nothing to change then.
          return JSON.stringify(next) === JSON.stringify(mine) ? mine : next;
        });
        return null;
      } catch (e) {
        return (e instanceof ApiError && e.code && ERRORS[e.code]) || FAILED;
      }
    };
    return {
      start: async (after, name) => {
        const failed = await run(async () => {
          // The round keeps what the one before asked as the plan holds it, so a question worded a moment ago lands first.
          await untilSaved();
          return apiStartFormRound(ownerId, projectId, tabId, { after, name }, share);
        });
        if (!failed) track('Form', 'Started', 'Round');
        return failed;
      },
      rename: async (round, name) => {
        const failed = await run(() =>
          apiRenameFormRound(ownerId, projectId, tabId, { round, name }, share),
        );
        if (!failed) track('Form', 'Renamed', 'Round');
        return failed;
      },
    };
  }, [projectId, tabId, ownerId, share, canEdit, published, changeFormQuietly]);
}
