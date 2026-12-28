'use client';

// The app's action page for an Offline item (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on
// liveworkspace.app"): the Explorer on liveworkspace.app sends Sync, Delete, Move to Folder and Move to Archived here,
// by a top-level visit (`/offline-action?do=…&id=…&return=…`, @liveworkspace/explorer/offline-action), since only a
// page on the app's own origin can write what it keeps in this browser. It does the one thing, sends the app's
// pointers again, and goes straight back. It is no Explorer page: a line saying what it is doing, and only for Move
// (or a visit that didn't come from liveworkspace.app) a question first. Each app's `app/offline-action/page.tsx`
// mounts it with its own Delete and Sync.

import { useEffect, useRef, useState } from 'react';
import type { App } from '@liveworkspace/index-client';
import {
  fromWorkspace,
  readOfflineAction,
  safeOfflineReturn,
  type OfflineAction,
} from '@liveworkspace/explorer/offline-action';
import {
  localChildren,
  moveThisBrowserItem,
  readThisBrowserStore,
  setThisBrowserArchived,
  thisBrowserDeleteCopy,
  type ThisBrowserFolder,
  type ThisBrowserItem,
} from '@liveworkspace/explorer/this-browser';
import { Button, buttonClassName } from '@liveworkspace/ui';
import { sendOfflinePointers } from '../../lib/offline-pointers';

export type OfflineActionPageProps = {
  app: App;
  // What the app calls one item, lower case: 'canvas', 'plan'.
  noun: string;
  // The person once known (an account or this browser's guest); `signedIn` for an account. Sync waits for it.
  identity: { ownerId: string; signedIn: boolean } | null;
  // Deletes one kept only in this browser, for good (the app's offline store's delete, which drops it from the list).
  remove: (id: string) => Promise<unknown>;
  // Moves one into the account (the app's own conversion), which drops it from the list.
  sync: (id: string, ownerId: string) => Promise<unknown>;
  // Where the page goes, and what it reads: the browser's, by default.
  location?: Pick<Location, 'search' | 'host' | 'replace'>;
  referrer?: string;
  // Sends the app's pointers again once done (lib/offline-pointers.ts).
  resend?: (app: App) => Promise<unknown>;
};

type Step =
  | { kind: 'start' }
  | { kind: 'ask'; action: 'delete' | 'sync'; item: ThisBrowserItem }
  | { kind: 'pick'; item: ThisBrowserItem; folders: ThisBrowserFolder[] }
  | { kind: 'working'; action: OfflineAction }
  | { kind: 'stopped'; message: string };

const WORKING: Record<OfflineAction, string> = {
  delete: 'Deleting…',
  sync: 'Syncing…',
  move: 'Moving…',
  archive: 'Moving to Archived…',
};

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The folders as the picker lists them: each after its parent, its depth beside it. */
function folderRows(folders: readonly ThisBrowserFolder[]) {
  const rows: { folder: ThisBrowserFolder; depth: number }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const folder of localChildren(folders, parentId)) {
      rows.push({ folder, depth });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

export function OfflineActionPage({
  app,
  noun,
  identity,
  remove,
  sync,
  location,
  referrer,
  resend = (a) => sendOfflinePointers(a, { force: true }),
}: OfflineActionPageProps) {
  const [step, setStep] = useState<Step>({ kind: 'start' });
  // The address and where it came from, read in the effect as the page opens (the page is prerendered: no browser
  // global at render), with the way back worked out from them.
  const read = useRef<{
    action: OfflineAction;
    id: string;
    at: Pick<Location, 'search' | 'host' | 'replace'> | undefined;
    back: string;
  } | null>(null);
  const [back, setBack] = useState('');

  const finish = () => read.current?.at?.replace(read.current.back);

  const run = async (action: OfflineAction, item: ThisBrowserItem, folderId?: string | null) => {
    setStep({ kind: 'working', action });
    try {
      if (action === 'delete') await remove(item.id);
      else if (action === 'sync') await sync(item.id, identity!.ownerId);
      else if (action === 'archive') {
        if (!setThisBrowserArchived(app, item.id, Date.now())) throw new Error('refused');
      } else {
        const moved = moveThisBrowserItem(app, item.id, folderId ?? null);
        // Moved out of Archived too, where an archived card's Change Folder sent it.
        const out = item.archivedAt ? setThisBrowserArchived(app, item.id, null) : true;
        if (!out || (!moved && (item.folderId ?? null) !== (folderId ?? null)))
          throw new Error('refused');
      }
    } catch {
      setStep({ kind: 'stopped', message: `Couldn’t finish that. The ${noun} is as it was.` });
      return;
    }
    // The Explorer reads the pointers as it loads: sent before going back, a failure left to the next visit.
    await resend(app).catch(() => {});
    finish();
  };

  // What the address asks, read once on the client: refused, missing, asked, picked or run.
  const signedIn = identity?.signedIn ?? null;
  useEffect(() => {
    if (step.kind !== 'start') return;
    const at = read.current?.at ?? location ?? window.location;
    const host = at?.host ?? '';
    const way = safeOfflineReturn(new URLSearchParams(at?.search ?? '').get('return'), host);
    setBack(way);
    const asked = read.current ?? readOfflineAction(at?.search ?? '');
    if (!asked) {
      setStep({ kind: 'stopped', message: 'There’s nothing to do here.' });
      return;
    }
    read.current = { action: asked.action, id: asked.id, at, back: way };
    const item = readThisBrowserStore(app).items.find((i) => i.id === asked.id);
    if (!item) {
      // The Explorer still listed it: send the list as it is now, so the entry goes.
      void resend(app).catch(() => {});
      setStep({ kind: 'stopped', message: `Couldn’t find that ${noun} in this browser.` });
      return;
    }
    if (asked.action === 'move') {
      setStep({ kind: 'pick', item, folders: readThisBrowserStore(app).folders });
      return;
    }
    if (asked.action === 'sync') {
      // Sync needs the account: wait until the person is known.
      if (signedIn === null) return;
      if (!signedIn) {
        setStep({ kind: 'stopped', message: `Sign in to sync this ${noun} to your account.` });
        return;
      }
    }
    if (asked.action !== 'archive' && !fromWorkspace(referrer ?? document.referrer, host)) {
      setStep({ kind: 'ask', action: asked.action, item });
      return;
    }
    void run(asked.action, item);
    // oxlint-disable-next-line react/exhaustive-deps -- read once as the page opens (and again once Sync knows who is here); `run` reads the newest props as it goes
  }, [step.kind, signedIn]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="flex w-full max-w-md flex-col items-center rounded-xl border border-slate-200 bg-white px-8 py-10 text-center shadow-lg shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900">
        <Body
          step={step}
          noun={noun}
          run={(action, item, folderId) => void run(action, item, folderId)}
          cancel={finish}
          back={back}
        />
      </div>
    </main>
  );
}

function Body({
  step,
  noun,
  run,
  cancel,
  back,
}: {
  step: Step;
  noun: string;
  run: (action: OfflineAction, item: ThisBrowserItem, folderId?: string | null) => void;
  cancel: () => void;
  back: string;
}) {
  if (step.kind === 'start' || step.kind === 'working')
    return (
      <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
        {step.kind === 'working' ? WORKING[step.action] : 'One moment…'}
      </p>
    );
  if (step.kind === 'stopped')
    return (
      <>
        <p role="alert" className="text-sm text-slate-700 dark:text-slate-200">
          {step.message}
        </p>
        <a href={back} className={`mt-6 ${buttonClassName({ variant: 'secondary', size: 'md' })}`}>
          Back to the Explorer
        </a>
      </>
    );
  const title = step.item.title || 'Untitled';
  if (step.kind === 'ask') {
    const copy =
      step.action === 'delete'
        ? thisBrowserDeleteCopy(noun, title)
        : {
            title: `Sync “${title}” to Your Account?`,
            message:
              'It moves into your account, where it is backed up and opens on your other devices, and leaves this browser.',
            confirmLabel: `Sync ${capitalised(noun)}`,
          };
    return (
      <>
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{copy.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {copy.message}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button size="md" variant="secondary" onClick={cancel}>
            Cancel
          </Button>
          <Button size="md" onClick={() => run(step.action, step.item)}>
            {copy.confirmLabel}
          </Button>
        </div>
      </>
    );
  }
  return <FolderPicker item={step.item} folders={step.folders} run={run} cancel={cancel} />;
}

/** Move to Folder: Offline's root and its folders in this browser, the item's own chosen to begin with. */
function FolderPicker({
  item,
  folders,
  run,
  cancel,
}: {
  item: ThisBrowserItem;
  folders: ThisBrowserFolder[];
  run: (action: OfflineAction, item: ThisBrowserItem, folderId?: string | null) => void;
  cancel: () => void;
}) {
  const [folder, setFolder] = useState<string | null>(item.folderId ?? null);
  const title = item.title || 'Untitled';
  const choice = (id: string | null, name: string, depth: number) => (
    <label
      key={id ?? 'root'}
      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
      style={{ paddingLeft: `${0.5 + depth}rem` }}
    >
      <input
        type="radio"
        name="offline-folder"
        checked={folder === id}
        onChange={() => setFolder(id)}
      />
      <span className="truncate">{name}</span>
    </label>
  );
  return (
    <>
      <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        {`Move “${title}” to a Folder`}
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Offline’s folders in this browser.
      </p>
      <fieldset className="mt-4 flex max-h-72 w-full flex-col overflow-y-auto">
        <legend className="sr-only">Folder</legend>
        {choice(null, 'Offline', 0)}
        {folderRows(folders).map(({ folder: f, depth }) => choice(f.id, f.name, depth + 1))}
      </fieldset>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button size="md" variant="secondary" onClick={cancel}>
          Cancel
        </Button>
        <Button size="md" onClick={() => run('move', item, folder)}>
          Move
        </Button>
      </div>
    </>
  );
}
