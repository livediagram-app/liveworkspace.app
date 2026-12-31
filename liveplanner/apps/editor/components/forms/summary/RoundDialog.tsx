'use client';

// Start New Round's confirmation and Rename Round (docs/specs/030-forms/forms.md "Starting and naming a round"): what
// starting does and leaves alone, and the round's name. What went wrong is said under the name, the dialog kept open. A
// round someone else starts meanwhile is said in the box, and moves on a suggested name nobody has changed.
import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import {
  ROUND_NAME_MAX,
  ROUND_NAME_TEXT,
  roundNameProblem,
  type FormDefinition,
} from '@liveplanner/forms';
import { Button, TextInput } from '@liveplanner/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { confirmHeroArt } from '@liveworkspace/ui/dialog-hero-art/confirm';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { DialogFooter } from '@liveworkspace/workbench/components/dialogs/DialogFooter';

// A press this soon after someone else's round arrived was meant for the box as it stood before it, so it starts nothing.
const ARRIVAL_GRACE_MS = 1_000;

export function RoundDialog({
  form,
  title,
  message,
  action,
  initial,
  current,
  renaming,
  onSave,
  onClose,
}: {
  form: FormDefinition;
  title: string;
  message?: readonly string[];
  action: string;
  // The name it opens on. A new round's moves on as others start rounds, until it is typed over.
  initial: string;
  // The form's round now, for a new one: a later round than the box opened on is someone else's.
  current?: { round: number; name: string };
  // The round being renamed, whose own name it may keep; absent for a new one.
  renaming?: number;
  // Null once it is done, else why not.
  onSave: (name: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const titleId = useId();
  const nameId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [opened] = useState({ name: initial, round: current?.round });
  const [typed, setTyped] = useState<string | null>(null);
  // The name on its way, so the box keeps it while this person's own round arrives.
  const [saving, setSaving] = useState<string | null>(null);
  const busy = saving !== null;
  const name = saving ?? typed ?? (current ? initial : opened.name);
  const round = current?.round;
  const arrived = !busy && current && round !== opened.round ? current : null;
  // Why it was refused, true of the round it was refused in.
  const [refusal, setRefusal] = useState<{ text: string; round: number | undefined } | null>(null);
  const failed = refusal && refusal.round === round ? refusal.text : null;
  // Said once a name was tried, so an emptied box is no mistake while it is being typed.
  const [tried, setTried] = useState(false);
  const problem = roundNameProblem(form, name, renaming);
  const error = failed ?? (tried && problem ? ROUND_NAME_TEXT(problem, name) : null);

  const arrivedAt = useRef<number | null>(null);
  const seenRound = useRef(round);
  useLayoutEffect(() => {
    if (seenRound.current === round) return;
    seenRound.current = round;
    arrivedAt.current = Date.now();
  }, [round]);
  // A suggestion that moves on under the caret is selected again, so typing still replaces it.
  const seenName = useRef(name);
  useLayoutEffect(() => {
    if (seenName.current === name) return;
    seenName.current = name;
    const input = inputRef.current;
    if (typed === null && input && document.activeElement === input) input.select();
  }, [name, typed]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (arrivedAt.current !== null && Date.now() - arrivedAt.current < ARRIVAL_GRACE_MS) return;
    setTried(true);
    setRefusal(null);
    if (problem) {
      inputRef.current?.focus();
      return;
    }
    if (renaming !== undefined && name.trim() === initial) return onClose();
    setSaving(name);
    const refused = await onSave(name.trim());
    setSaving(null);
    if (refused === null) onClose();
    else setRefusal({ text: refused, round });
  };

  return (
    <Dialog open onClose={onClose} titleId={titleId} closeOnEscape={!busy}>
      <form onSubmit={(e) => void save(e)} noValidate>
        <HeroDialogHeader art={confirmHeroArt} titleId={titleId} title={title} />
        <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          {message?.map((line) => (
            <p key={line} className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {line}
            </p>
          ))}
          <div>
            {/* There before it has anything to say, so a screen reader reads it out as it does. */}
            {current ? (
              <div role="status">
                {arrived ? (
                  <Callout tone="info" size="md" className="mb-4">
                    {`Someone just started ${arrived.name}. If you start another now, new responses join yours instead of ${arrived.name}.`}
                  </Callout>
                ) : null}
              </div>
            ) : null}
            <label
              htmlFor={nameId}
              className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-100"
            >
              Round Name
            </label>
            <TextInput
              id={nameId}
              ref={inputRef}
              value={name}
              maxLength={ROUND_NAME_MAX}
              autoComplete="off"
              disabled={busy}
              invalid={!!error}
              {...(error ? { hintId: errorId } : {})}
              onChange={(e) => {
                setTyped(e.target.value);
                setRefusal(null);
                arrivedAt.current = null;
              }}
              onFocus={(e) => e.target.select()}
            />
            <p
              id={errorId}
              role="alert"
              className="mt-1.5 text-[13px] text-red-700 empty:hidden dark:text-red-400"
            >
              {error}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            {action}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
