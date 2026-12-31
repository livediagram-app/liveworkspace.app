'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, useEscape } from '@liveworkspace/ui';
import { HeaderCloseWell } from '@liveworkspace/ui';
import { DialogFooter } from '../dialogs/DialogFooter';
import { useModalGuard } from '../../hooks/ui/useModalGuard';
import { randomName, type Participant } from '../../lib/identity';
import { CanvasModalCard } from './CanvasModalCard';
import { IdentityNameRow } from './IdentityNameRow';
import { SparkleIcon } from './template-picker-icons';

// The visitor name prompt (docs/specs/007-editor/new-item-route.md): someone joining another person's item
// confirms the name others will see on their cursor and comments before they join. Join keeps the name typed, Cancel,
// the X and Escape the one they had. A signed-in visitor's name is their account's, shown locked.
export function IdentityPrompt({
  noun,
  help,
  participant,
  itemName,
  lockedName,
  canComment = true,
  onJoin,
  onCancel,
}: {
  // What the product calls its item: "site", "design".
  noun: string;
  // The product's help link for the header.
  help: ReactNode;
  participant: Participant;
  // Greets the visitor by the item ("Welcome to 'API sketch'").
  itemName?: string;
  // The account's name: the input reads it, locked.
  lockedName?: string | null;
  // False for a Viewer, who never comments (docs/specs/013-workspace/share-roles.md): the name shows on its cursor
  // alone, so the footer never promises comments it cannot write.
  canComment?: boolean;
  onJoin: (name: string) => void;
  onCancel: () => void;
}) {
  // Over the canvas: silence its shortcut and paste listeners behind it (@liveworkspace/workbench/lib/modal-guard).
  useModalGuard(true);
  const nameLocked = !!lockedName;
  const [name, setName] = useState(lockedName ?? participant.name);
  // The participant resolves after mount (a 'Guest' placeholder first): the field follows it until the visitor types.
  const nameEdited = useRef(false);
  useEffect(() => {
    if (nameLocked || nameEdited.current) return;
    setName(participant.name);
  }, [participant.name, nameLocked]);
  useEscape(onCancel);
  const effectiveName = name.trim() || participant.name;
  const title = itemName?.trim() ? `Welcome to '${itemName.trim()}'` : `Welcome to this ${noun}`;
  return (
    <CanvasModalCard label="Confirm your name" width="sm:w-[26rem]">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 pb-5 pt-6 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
            {nameLocked
              ? `This is the name from your account; others will see it on this ${noun}.`
              : `Pick the name people will see while you collaborate on this ${noun}.`}
          </p>
        </div>
        {/* Help and the close, one pill, pulled 8px up and down: its 44px centres on the title's 28px line. */}
        <div className="-my-2 shrink-0">
          <HeaderCloseWell help={help} onClose={onCancel} />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-6 pb-8 pt-5">
        <IdentityNameRow
          randomName={randomName}
          participant={participant}
          name={name}
          effectiveName={effectiveName}
          nameLocked={nameLocked}
          onChangeName={(next) => {
            nameEdited.current = true;
            setName(next);
          }}
        />
      </div>
      <DialogFooter>
        <p className="mr-auto text-[11px] text-slate-500 dark:text-slate-400">
          {canComment
            ? 'Other participants will see this name on your cursor and comments.'
            : 'Other participants will see this name on your cursor.'}
        </p>
        <Button variant="secondary" size="xs" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="xs" onClick={() => onJoin(effectiveName)} className="gap-1.5 px-4 shadow-sm">
          <SparkleIcon />
          Join
        </Button>
      </DialogFooter>
    </CanvasModalCard>
  );
}
