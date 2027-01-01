'use client';

// Rename, asked from the viewer, where there is no row to type in: the name without its extension, which a file keeps.

import { useId, useState } from 'react';
import { extensionOf, FILE_NAME_MAX, stemOf } from '@liveworkspace/files';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { saveToLibraryHeroArt } from '@liveworkspace/ui/dialog-hero-art/save-to-library';
import { ExplorerHelp } from '../help-articles';
import { Dialog, DialogFooter } from '../ui/Dialog';
import { FOCUS_RING } from '../ui/classes';

export function RenameFileDialog({
  name,
  onRename,
  onClose,
}: {
  name: string;
  onRename: (name: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => stemOf(name));
  const field = useId();
  const title = useId();
  const ext = extensionOf(name);
  const typed = draft.trim();
  return (
    <Dialog onClose={onClose} titleId={title} ariaLabel="Rename File" size="sm">
      <HeroDialogHeader
        art={saveToLibraryHeroArt}
        titleId={title}
        title="Rename File"
        subtitle={ext ? `It stays a .${ext} file.` : undefined}
        help={<ExplorerHelp article="uploadedFiles" />}
        onClose={onClose}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!typed) return;
          onRename(ext ? `${typed}.${ext}` : typed);
          onClose();
        }}
      >
        <div className="flex flex-col gap-3 px-5 py-5">
          <label htmlFor={field} className="sr-only">
            Name
          </label>
          <div className="flex items-center gap-2">
            <input
              id={field}
              value={draft}
              maxLength={FILE_NAME_MAX}
              autoComplete="off"
              onFocus={(e) => e.target.select()}
              onChange={(e) => setDraft(e.target.value)}
              className={`h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 ${FOCUS_RING}`}
            />
            {ext ? (
              <span className="shrink-0 text-sm text-slate-600 dark:text-slate-300">{`.${ext}`}</span>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="secondary" size="xs" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="xs" disabled={!typed}>
            Rename
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
