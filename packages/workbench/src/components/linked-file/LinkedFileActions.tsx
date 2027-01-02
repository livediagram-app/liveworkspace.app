'use client';

// What a selected linked file's toolbar leads with (liveworkspace/docs/specs/004-index/linked-files.md "Selected"): Open File
// for whoever can open it, whatever their role here, and Replace for whoever may set it. Named in words, as the two are
// what a file is selected for; the toolbar around it keeps More and Delete.
import type { ReactNode } from 'react';
import type { LinkedFile } from '@liveworkspace/element-model/linked-file';
import { lucideMaximize2, lucideReplace, lucideTrash2 } from '@liveworkspace/icons/lucide';
import { lucideGlyph, Tooltip } from '@liveworkspace/ui';
import { chooseLinkedFile, openLinkedFile } from './linked-file-desk';
import { linkedFileWords as words } from './linked-file-words';
import { useLinkedFile } from './useLinkedFile';

const OpenGlyph = lucideGlyph(lucideMaximize2, 15);
const ReplaceGlyph = lucideGlyph(lucideReplace, 15);
const TrashGlyph = lucideGlyph(lucideTrash2, 15);

export function LinkedFileActions({
  elementId,
  file,
  canReplace,
  onDelete,
}: {
  elementId: string;
  file: LinkedFile;
  canReplace: boolean;
  // For a toolbar that is nothing but these: Delete after a rule.
  onDelete?: (() => void) | undefined;
}) {
  const here = useLinkedFile(file.id).status === 'here';
  return (
    <>
      {here ? (
        <Action label={words.open} onPress={() => openLinkedFile(file.id)}>
          <OpenGlyph />
        </Action>
      ) : null}
      {canReplace ? (
        <Action
          label={here ? words.replace : words.chooseAnother}
          onPress={() => chooseLinkedFile(elementId)}
        >
          <ReplaceGlyph />
        </Action>
      ) : null}
      {onDelete ? (
        <>
          <span aria-hidden className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700" />
          <Tooltip label="Delete">
            <button
              type="button"
              aria-label="Delete"
              onClick={onDelete}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <TrashGlyph />
            </button>
          </Tooltip>
        </>
      ) : null}
    </>
  );
}

function Action({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex h-8 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      {children}
      {label}
    </button>
  );
}
