'use client';

// Start New Round's confirmation and Rename Round (docs/specs/030-forms/forms.md "Starting and naming a round"): what
// starting does and leaves alone, and the round's name. What went wrong is said under the name, the dialog kept open.
import { useId, useRef, useState, type FormEvent } from 'react';
import {
  ROUND_NAME_MAX,
  ROUND_NAME_TEXT,
  roundNameProblem,
  type FormDefinition,
} from '@liveplanner/forms';
import { Button, TextInput } from '@liveplanner/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { confirmHeroArt } from '@liveworkspace/ui/dialog-hero-art/confirm';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { DialogFooter } from '@liveworkspace/workbench/components/dialogs/DialogFooter';

export function RoundDialog({
  form,
  title,
  message,
  action,
  initial,
  renaming,
  onSave,
  onClose,
}: {
  form: FormDefinition;
  title: string;
  message?: readonly string[];
  action: string;
  // The name it opens on.
  initial: string;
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
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // Said once a name was tried, so an emptied box is no mistake while it is being typed.
  const [tried, setTried] = useState(false);
  const problem = roundNameProblem(form, name, renaming);
  const error = failed ?? (tried && problem ? ROUND_NAME_TEXT(problem, name) : null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setFailed(null);
    if (problem) {
      inputRef.current?.focus();
      return;
    }
    if (renaming !== undefined && name.trim() === initial) return onClose();
    setBusy(true);
    const refused = await onSave(name.trim());
    setBusy(false);
    if (refused === null) onClose();
    else setFailed(refused);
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
                setName(e.target.value);
                setFailed(null);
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
