'use client';

// Delete Space for the reader's own space, or any that their new files go to (liveworkspace/docs/specs/003-accounts/
// ending-a-space.md "Where the files go"): what becomes of the files they made there, said and chosen before anything
// goes. Moving them is the choice selected. Deleting them for good says how many, asks for a tick, and is refused by the
// server if there are any more or fewer by then. Those other people may have made are said apart, and the tick names them.
// Its own chunk.

import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button, Dialog, DialogFooter } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { confirmHeroArt } from '@liveworkspace/ui/dialog-hero-art/confirm';
import { safestChoice } from '@liveworkspace/ui/space-choice';
import { isAbort } from '../../data/errors';
import { teamErrorMessage, type SpaceEnding, type TeamResult } from '../../data/teams';
import { useExplorer } from '../../explorer/context';
import { SKELETON } from '../../ui/classes';
import { useTeams } from '../context';
import { BODY, SpaceSelect, useOtherSpaces } from './parts';
import { andPerhaps, files, othersWords, PLAN_ENDS, unknownWords } from './words';

type Count = { mine: number; others: number; unknown?: number };
type Load = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; count: Count };

export function DeleteSpaceDialog({
  space,
  own,
  onClose,
  onDelete,
}: {
  space: { id: string; name: string };
  /** The reader's own: the files they made in it need somewhere to go. Any other gives everyone's back. */
  own: boolean;
  onClose: () => void;
  onDelete: (ending: SpaceEnding) => Promise<TeamResult<unknown>>;
}) {
  const { client } = useExplorer();
  const { myTeams } = useTeams();
  const titleId = useId();
  const [load, setLoad] = useState<Load>({ state: own ? 'loading' : 'ready', count: NONE });
  const [epoch, setEpoch] = useState(0);
  const [choice, setChoice] = useState<'move' | 'delete'>('move');
  const [agreed, setAgreed] = useState(false);
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { others, isDefault, nextDefault, setNextDefault } = useOtherSpaces(myTeams, space.id);
  useEffect(() => {
    if (!own) return;
    const controller = new AbortController();
    client.spaceEnding(space.id, { signal: controller.signal }).then(
      (count) => setLoad({ state: 'ready', count }),
      (e: unknown) => {
        if (!isAbort(e)) setLoad({ state: 'failed' });
      },
    );
    return () => controller.abort();
  }, [client, own, space.id, epoch]);

  const count = load.state === 'ready' ? load.count : NONE;
  const target = others.some((o) => o.id === to) ? to : safestChoice(others);
  const asks = own && count.mine > 0;
  const forGood = asks && choice === 'delete';
  const one = count.mine === 1;
  const unknown = count.unknown ?? 0;
  const perhaps = unknownWords(unknown, count.mine);
  const ready =
    load.state === 'ready' && myTeams !== null && others.length > 0 && (!forGood || agreed);

  const send = async () => {
    setBusy(true);
    setError(null);
    const result = await onDelete({
      ...(own
        ? forGood
          ? { files: 'delete' as const, count: count.mine, ...(unknown > 0 ? { unknown } : {}) }
          : { files: 'move' as const, to: target! }
        : {}),
      ...(isDefault && nextDefault ? { defaultSpaceId: nextDefault } : {}),
    });
    if (result.ok) return;
    setBusy(false);
    setError(teamErrorMessage(result.error));
    if (result.error === 'files_changed') {
      // Nothing went. The new number is read, and agreed to afresh.
      setAgreed(false);
      setLoad({ state: 'loading' });
      setEpoch((n) => n + 1);
    }
  };

  const otherFiles = othersWords(count.others);
  return (
    // Cancel is the first control, so it holds the focus: nothing goes by an Enter carried over from the menu. Nothing
    // closes it while the space is going.
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      closeOnEscape={!busy}
      beforeClose={() => !busy}
    >
      <HeroDialogHeader art={confirmHeroArt} titleId={titleId} title={`Delete ${space.name}?`} />
      <div className={BODY} aria-busy={load.state === 'loading' || undefined}>
        <p className="m-0">
          <bdi>{space.name}</bdi>
          {` goes from every app, for everyone in it. ${
            own ? '' : 'Files kept in it go back to whoever made them. '
          }${PLAN_ENDS}`}
        </p>
        {load.state === 'loading' ? (
          <div className="flex flex-col gap-2" data-ending="loading">
            <span className="sr-only" role="status">
              Counting the files in it
            </span>
            <span className={`h-14 w-full ${SKELETON}`} />
            <span className={`h-14 w-full ${SKELETON}`} />
          </div>
        ) : load.state === 'failed' ? (
          <Callout
            tone="error"
            role="alert"
            action={{
              label: 'Try Again',
              onSelect: () => {
                setLoad({ state: 'loading' });
                setEpoch((n) => n + 1);
              },
            }}
          >
            Couldn’t count the files in it, so it can’t be deleted just now.
          </Callout>
        ) : (
          <>
            {asks ? (
              <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={busy}>
                <legend className="mb-2 p-0 text-[13px] font-medium text-slate-900 dark:text-slate-100">
                  {`The ${files(count.mine).replace('file', 'File')} You Made in It`}
                </legend>
                <Option
                  checked={choice === 'move'}
                  onSelect={() => setChoice('move')}
                  label={one ? 'Move It' : 'Move Them'}
                  line={
                    one
                      ? 'To another of your spaces, with its folder. It stays in the Trash or Archive if it’s there.'
                      : 'To another of your spaces, with their folders, Trash and Archive.'
                  }
                  data="move"
                >
                  <SpaceSelect
                    label={one ? 'Move File To' : 'Move Files To'}
                    choices={others}
                    value={target}
                    onChange={setTo}
                    disabled={busy}
                    data="to"
                  />
                </Option>
                <Option
                  checked={choice === 'delete'}
                  onSelect={() => setChoice('delete')}
                  label={one ? 'Delete It for Good' : 'Delete Them for Good'}
                  line={
                    one
                      ? 'The one file, even if it’s in its Trash or Archive. It doesn’t go to the Trash, and this can’t be undone.'
                      : `All ${files(count.mine)}, any in its Trash and Archive included. They don’t go to the Trash, and this can’t be undone.`
                  }
                  data="delete"
                >
                  {perhaps ? (
                    <div className="mb-2" data-ending="unknown">
                      <Callout tone="warning">{perhaps}</Callout>
                    </div>
                  ) : null}
                  <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[13px] text-slate-900 pointer-coarse:min-h-11 dark:text-slate-100">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
                    />
                    {`I know ${count.mine === 1 ? 'this file' : `these ${files(count.mine)}`} can’t be brought back${
                      unknown > 0 ? andPerhaps(unknown, count.mine) : ''
                    }`}
                  </label>
                </Option>
              </fieldset>
            ) : null}
            {otherFiles ? (
              <p className="m-0" data-ending="others">
                {otherFiles}
              </p>
            ) : null}
            {isDefault ? (
              <SpaceSelect
                label="New Files Go To"
                choices={others}
                value={nextDefault}
                onChange={setNextDefault}
                disabled={busy}
                data="default"
                // Who sees it is already said just above, when the files are moving to the same space.
                saidAbove={asks && !forGood && nextDefault === target}
              />
            ) : null}
          </>
        )}
        {error ? (
          <Callout tone="error" role="alert">
            {error}
          </Callout>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose} disabled={busy} autoFocus>
          Cancel
        </Button>
        <Button variant="primary" busy={busy} disabled={!ready} onClick={() => void send()}>
          {forGood
            ? `Delete Space and ${files(count.mine).replace('file', 'File')}`
            : 'Delete Space'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

const NONE: Count = { mine: 0, others: 0 };

/** One of the two choices: a radio, its line, and what it asks once it is the one chosen. */
function Option({
  checked,
  onSelect,
  label,
  line,
  data,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  label: string;
  line: string;
  data: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div
      data-ending-choice={data}
      className={`flex flex-col rounded-xl border transition-colors duration-micro has-[>label>:focus-visible]:ring-2 has-[>label>:focus-visible]:ring-brand-500 ${
        checked
          ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-500/15'
          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
      }`}
    >
      <label className="flex min-h-11 cursor-pointer items-start gap-3 px-3 py-2.5">
        <input
          type="radio"
          name="space-files"
          checked={checked}
          onChange={onSelect}
          aria-describedby={id}
          className="mt-0.5 size-4 shrink-0 accent-brand-600 dark:accent-brand-400"
        />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</span>
          <span id={id} className="text-xs text-pretty">
            {line}
          </span>
        </span>
      </label>
      {checked ? <div className="px-3 pb-3 pl-10">{children}</div> : null}
    </div>
  );
}
