'use client';

// An archived file at its own address, in every editor (liveworkspace/docs/specs/004-index/one-explorer.md "The editor's
// archived card"): it opens no editor, says it is in the Archive, and gives whoever may bring it back a button that does,
// or says who can. NotFound draws it (`archived`), so each editor's binding of that card names the file in its own word.

import { Button, lucideGlyph } from '@liveworkspace/ui';
import { lucideFolder, lucideRotateCcw } from '@liveworkspace/icons/lucide';
import {
  useArchivedFile,
  type ArchivedFile,
  type ArchivedFileDeps,
} from '../../hooks/persistence/useArchivedFile';

const FolderIcon = lucideGlyph(lucideFolder, 16);
const BringBackIcon = lucideGlyph(lucideRotateCcw, 16);

// Lucide's archive box, drawn as the Explorer's Archived row draws it, so the card and the row read as one place.
function ArchiveBoxIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  );
}

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The card's second sentence: the way back for someone who has it, else who does. None while that is asked. */
function wayBack({ here, framed }: ArchivedFile, may: 'unknown' | 'yes' | 'no'): string {
  if (may === 'unknown') return '';
  if (may === 'yes')
    return here
      ? ' Bring it back to Offline to work on it again.'
      : ' Bring it back to its space’s Files to work on it again.';
  return here && framed
    ? ' Open it in its own tab to bring it back.'
    : ' Anyone in its space who can edit it can bring it back.';
}

export function ArchivedCard({
  noun,
  file,
  onOpenExplorer,
  deps,
}: {
  noun: string;
  file: ArchivedFile;
  onOpenExplorer?: () => void;
  deps?: ArchivedFileDeps;
}) {
  const { may, busy, failed, bringBack } = useArchivedFile(file, deps);
  const where = file.here ? 'in Offline’s Archive in this browser' : 'in its space’s Archive';
  const shown = may === 'yes';
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className="pointer-events-auto flex max-w-md animate-pop-in flex-col items-center rounded-xl border border-slate-200 bg-white px-8 py-10 text-center shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <ArchiveBoxIcon />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-slate-900 dark:text-slate-100">
          {`${capitalised(noun)} Archived`}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {`This ${noun} is ${where}, so it can’t be opened or edited.${wayBack(file, may)}`}
        </p>
        {failed ? (
          <p role="alert" className="mt-3 text-sm font-medium text-rose-700 dark:text-rose-300">
            Couldn’t bring it back. Try again.
          </p>
        ) : null}
        {onOpenExplorer || shown ? (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {onOpenExplorer ? (
              <Button size="md" variant="secondary" onClick={onOpenExplorer}>
                <FolderIcon />
                Open Explorer
              </Button>
            ) : null}
            {shown ? (
              <Button size="md" className="shadow-sm" busy={busy} onClick={() => void bringBack()}>
                <BringBackIcon />
                Bring Back
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
