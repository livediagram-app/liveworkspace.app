'use client';

// The app's action page for an Offline item (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on
// liveworkspace.app"): the Explorer on liveworkspace.app sends Sync, Delete, Move to Folder, Move to Archived and Bring Back here,
// by a top-level visit (`/offline-action?do=…&id=…&return=…`, @liveworkspace/explorer/offline-action), since only a
// page on the app's own origin can write what it keeps in this browser. It does the one thing, sends the app's
// pointers again, and goes straight back. It is no Explorer page: one card ("How the action page looks") drawing what
// it is doing to the item. A question comes first only for Move, for Sync of an item in a local folder (where it goes is
// an offer the Explorer couldn't make: "Where Sync puts it"), and for a visit that didn't come from liveworkspace.app.
// Each app's `app/offline-action/page.tsx` mounts it with its own Delete and Sync.

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { App, IndexClient, Item } from '@liveworkspace/index-client';
import { ownSpaceOfToken } from '@liveworkspace/index-client/browser';
import {
  fromWorkspace,
  readOfflineAction,
  safeOfflineReturn,
  type OfflineAction,
} from '@liveworkspace/explorer/offline-action';
import {
  bringBackThisBrowserItem,
  localChildren,
  moveThisBrowserItem,
  readThisBrowserStore,
  setThisBrowserArchived,
  thisBrowserDeleteCopy,
  type ThisBrowserFolder,
  type ThisBrowserItem,
} from '@liveworkspace/explorer/this-browser';
import {
  putInPlace,
  syncIntoPlace,
  type OfferedPlace,
  type PlaceCalls,
  type SyncPlace,
} from '@liveworkspace/explorer/sync-into-place';
import { Button, buttonClassName } from '@liveworkspace/ui';
import { ownSpaceName, sayTokenOwnSpace } from '@liveworkspace/ui/own-space';
import { workbench } from '../../bindings';
import { indexClient } from '../../lib/index-client';
import { sendOfflinePointers } from '../../lib/offline-pointers';
import { OfflineActionArt } from './OfflineActionArt';
import {
  ACTION_BUTTON,
  ACTIONS,
  ItemChip,
  OfflineActionCard,
  WorkingBar,
} from './OfflineActionCard';
import { FolderGlyph, SyncQuestion } from './OfflineActionPlace';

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
  // The index, where a synced item's folder is found and the item moved into it: this app's, by default.
  client?: PlaceClient;
};

type PlaceClient = Pick<IndexClient, 'listFolders' | 'getItem' | 'updateItem'>;

/** The verbs a visit from anywhere but liveworkspace.app asks about first (Move always asks where to, and Sync
 *  has its own question, `place`). */
type AskedFirst = 'delete' | 'unarchive';

export type OfflineActionStep =
  | { kind: 'start' }
  | { kind: 'ask'; action: AskedFirst; item: ThisBrowserItem }
  // Sync's question: `named` is the item's local folder (null: the top of Offline), `own` the person's own space.
  | { kind: 'place'; item: ThisBrowserItem; named: string | null; own: string }
  | { kind: 'pick'; item: ThisBrowserItem; folders: ThisBrowserFolder[] }
  | { kind: 'working'; action: OfflineAction; item: ThisBrowserItem; to?: string }
  // Shown only for the moment the page takes to go back: nothing waits on it.
  | { kind: 'done'; action: OfflineAction; item: ThisBrowserItem }
  // In the account, in the person's own space (`own`), but not moved into the folder it was offered.
  | { kind: 'unplaced'; item: ThisBrowserItem; place: SyncPlace; folder: string; own: string }
  // The item, where there is one, left as it was.
  | { kind: 'stopped'; message: string; on?: { action: OfflineAction; item: ThisBrowserItem } };

// What each verb's working and done lines say, and the quieter line under each.
const WORDS: Record<OfflineAction, { working: string; doing: string; done: string }> = {
  delete: { working: 'Deleting…', doing: 'Removing this browser’s copy.', done: 'Deleted' },
  sync: {
    working: 'Syncing…',
    doing: 'Moving it into your account.',
    done: 'Synced to Your Account',
  },
  move: { working: 'Moving…', doing: 'Into its new folder.', done: 'Moved' },
  archive: {
    working: 'Moving to Archived…',
    doing: 'Out of every other list, still in this browser.',
    done: 'Moved to Archived',
  },
  unarchive: {
    working: 'Bringing Back…',
    doing: 'Out of the Archive, into Offline’s Files.',
    done: 'Brought Back',
  },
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

/** How long the send of the pointers waits to hear who is here, then goes as it can. */
export const IDENTITY_WAIT_MS = 5000;

/** The index's calls for putting a synced item in its folder; only what changes is sent, as the Explorer's move does. */
const placeCalls = (client: PlaceClient): PlaceCalls => ({
  getItem: client.getItem,
  move: async (item: Item, { folderId, teamId }: SyncPlace) => {
    await client.updateItem(item.id, teamId === item.teamId ? { folderId } : { folderId, teamId });
    return true;
  },
});

/** What a run is given beside its item: Move's folder, Sync's offered place, and where either goes, in words. */
type RunWith = { folderId?: string | null; offered?: OfferedPlace; to?: string };

export function OfflineActionPage({
  app,
  noun,
  identity,
  remove,
  sync,
  location,
  referrer,
  resend = (a) => sendOfflinePointers(a, { force: true }),
  client = indexClient,
}: OfflineActionPageProps) {
  const [step, setStep] = useState<OfflineActionStep>({ kind: 'start' });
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

  // The pointers go as whoever is here (lib/offline-pointers.ts). Before the account has answered, a signed-in person's
  // Bearer isn't in place yet, and the list would be sent as nobody and skipped: so the send waits for it, a little.
  const [known] = useState(() => {
    let settle!: () => void;
    const promise = new Promise<void>((resolve) => (settle = resolve));
    return { promise, settle };
  });
  useEffect(() => {
    if (identity) known.settle();
  }, [identity, known]);
  const sendPointers = async () => {
    await Promise.race([known.promise, new Promise((r) => setTimeout(r, IDENTITY_WAIT_MS))]);
    await resend(app);
  };

  // One run at a time: a second press in the same moment never deletes, syncs or moves twice.
  const running = useRef(false);

  // The Explorer reads the pointers as it loads: sent before going back, a failure left to the next visit.
  const goBack = async (action: OfflineAction, item: ThisBrowserItem) => {
    await sendPointers().catch(() => {});
    // Committed before going back, so the done frame is what shows while the browser leaves: one render, no wait.
    flushSync(() => setStep({ kind: 'done', action, item }));
    finish();
  };

  // In the account, but not in its folder: it has left this browser, so the pointers go all the same.
  const leaveUnplaced = async (step: Extract<OfflineActionStep, { kind: 'unplaced' }>) => {
    await sendPointers().catch(() => {});
    running.current = false;
    setStep(step);
  };

  // Try Again after a sync whose move failed: the move alone, never a second sync.
  const placeAgain = async (step: Extract<OfflineActionStep, { kind: 'unplaced' }>) => {
    if (running.current) return;
    running.current = true;
    const { item, place, folder, own } = step;
    setStep({ kind: 'working', action: 'move', item, to: `${folder}, in ${own}` });
    if (await putInPlace(item.id, place, placeCalls(client))) await goBack('move', item);
    else await leaveUnplaced(step);
  };

  const run = async (
    action: OfflineAction,
    item: ThisBrowserItem,
    { folderId, offered, to }: RunWith = {},
  ) => {
    if (running.current) return;
    running.current = true;
    setStep({ kind: 'working', action, item, ...(to ? { to } : {}) });
    let placed = true;
    try {
      if (action === 'delete') await remove(item.id);
      else if (action === 'sync') {
        const toAccount = () => sync(item.id, identity!.ownerId);
        // Only one from a local folder was offered a place to be put in.
        if (offered && item.folderId)
          placed = await syncIntoPlace(toAccount, item.id, offered.place, placeCalls(client));
        else await toAccount();
      } else if (action === 'archive') {
        if (!setThisBrowserArchived(app, item.id, Date.now())) throw new Error('refused');
      } else if (action === 'unarchive') {
        if (!bringBackThisBrowserItem(app, item.id)) throw new Error('refused');
      } else {
        const moved = moveThisBrowserItem(app, item.id, folderId ?? null);
        // Moved out of Archived too, where an archived one's Change Folder sent it.
        const out = item.archivedAt ? setThisBrowserArchived(app, item.id, null) : true;
        if (!out || (!moved && (item.folderId ?? null) !== (folderId ?? null)))
          throw new Error('refused');
      }
    } catch {
      running.current = false;
      setStep({
        kind: 'stopped',
        message: `Couldn’t finish that. The ${noun} is as it was.`,
        on: { action, item },
      });
      return;
    }
    // Not put where it was offered: with no folder of its name that is still the person's own space, as it said.
    if (!placed && offered?.folder) {
      const { place, folder } = offered;
      await leaveUnplaced({
        kind: 'unplaced',
        item,
        place,
        folder: folder.name,
        own: ownSpaceName(),
      });
      return;
    }
    await goBack(action, item);
  };

  // What the address asks, read once on the client: refused, missing, asked, picked or run.
  const signedIn = identity?.signedIn ?? null;
  // Whether Sync can name the person's own space: their token says it, read only for Sync and waited for a little.
  const [ownKnown, setOwnKnown] = useState(false);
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
      void sendPointers().catch(() => {});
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
        setStep({
          kind: 'stopped',
          message: `Sign in to sync this ${noun} to your account.`,
          on: { action: 'sync', item },
        });
        return;
      }
      if (!ownKnown) return;
      const own = ownSpaceName();
      const folders = readThisBrowserStore(app).folders;
      const named = folders.find((f) => f.id === item.folderId)?.name ?? null;
      if (named === null && fromWorkspace(referrer ?? document.referrer, host))
        void run('sync', item, { to: own });
      else setStep({ kind: 'place', item, named, own });
      return;
    }
    if (asked.action !== 'archive' && !fromWorkspace(referrer ?? document.referrer, host)) {
      setStep({ kind: 'ask', action: asked.action, item });
      return;
    }
    void run(asked.action, item);
    // oxlint-disable-next-line react/exhaustive-deps -- read once as the page opens (and again once Sync knows who is here); `run` reads the newest props as it goes
  }, [step.kind, signedIn, ownKnown]);

  useEffect(() => {
    if (!signedIn || read.current?.action !== 'sync') return;
    let waiting = true;
    const settle = (token: string | null) => {
      if (!waiting) return;
      waiting = false;
      sayTokenOwnSpace(ownSpaceOfToken(token));
      setOwnKnown(true);
    };
    const timer = setTimeout(() => settle(null), IDENTITY_WAIT_MS);
    workbench.api.currentBearer().then(settle, () => settle(null));
    return () => {
      waiting = false;
      clearTimeout(timer);
    };
  }, [signedIn]);

  return (
    <OfflineActionView
      app={app}
      step={step}
      noun={noun}
      client={client}
      run={(action, item, how) => void run(action, item, how)}
      placeAgain={(unplaced) => void placeAgain(unplaced)}
      cancel={finish}
      back={back}
    />
  );
}

/** The question's words, for a verb reached from anywhere but liveworkspace.app's Explorer. */
function askCopy(action: AskedFirst, noun: string, title: string) {
  if (action === 'delete') return thisBrowserDeleteCopy(noun, title);
  return {
    title: `Bring Back “${title}”?`,
    message:
      'It leaves the Archive for Offline’s Files, still in this browser alone, and opens again.',
    confirmLabel: 'Bring Back',
  };
}

type Run = (action: OfflineAction, item: ThisBrowserItem, how?: RunWith) => void;

const named = (item: ThisBrowserItem) => item.title || 'Untitled';

/** What the page shows for one step: the card, its drawing and its words. */
export function OfflineActionView({
  app,
  step,
  noun,
  client,
  run,
  placeAgain,
  cancel,
  back,
}: {
  app: App;
  step: OfflineActionStep;
  noun: string;
  client: PlaceClient;
  run: Run;
  placeAgain: (step: Extract<OfflineActionStep, { kind: 'unplaced' }>) => void;
  cancel: () => void;
  back: string;
}) {
  if (step.kind === 'start')
    return (
      <OfflineActionCard app={app} stage={null}>
        <p role="status" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          One moment…
        </p>
        <WorkingBar />
      </OfflineActionCard>
    );
  if (step.kind === 'working' || step.kind === 'done') {
    const words = WORDS[step.action];
    const working = step.kind === 'working';
    const doing = working && step.to ? `Into ${step.to}.` : words.doing;
    return (
      <OfflineActionCard
        app={app}
        stage={<OfflineActionArt scene={step.action} phase={working ? 'working' : 'done'} />}
      >
        <ItemChip title={named(step.item)} />
        <p role="status" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {working ? words.working : words.done}
        </p>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {working ? doing : 'Taking you back to the Explorer.'}
        </p>
        {working ? <WorkingBar /> : null}
      </OfflineActionCard>
    );
  }
  if (step.kind === 'stopped')
    return (
      <OfflineActionCard
        app={app}
        stage={<OfflineActionArt scene={step.on?.action ?? 'none'} phase="stopped" />}
      >
        {step.on ? <ItemChip title={named(step.on.item)} /> : null}
        <p
          role="alert"
          className="text-base font-semibold text-pretty text-slate-900 dark:text-slate-100"
        >
          {step.message}
        </p>
        <a href={back} className={`mt-6 ${buttonClassName({ variant: 'secondary', size: 'md' })}`}>
          Back to the Explorer
        </a>
      </OfflineActionCard>
    );
  if (step.kind === 'unplaced')
    return (
      <OfflineActionCard app={app} stage={<OfflineActionArt scene="move" phase="stopped" />}>
        <ItemChip title={named(step.item)} />
        <div role="alert">
          <p className="text-base font-semibold text-pretty text-slate-900 dark:text-slate-100">
            {`Synced, but not moved into ${step.folder}`}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-pretty break-words text-slate-600 dark:text-slate-400">
            {`It’s safe in your account, in ${step.own}.`}
          </p>
        </div>
        <div className={ACTIONS}>
          <a
            href={back}
            className={buttonClassName({
              variant: 'secondary',
              size: 'md',
              className: ACTION_BUTTON,
            })}
          >
            Back to the Explorer
          </a>
          <Button size="md" className={ACTION_BUTTON} onClick={() => placeAgain(step)}>
            Try Again
          </Button>
        </div>
      </OfflineActionCard>
    );
  const title = named(step.item);
  if (step.kind === 'place')
    return (
      <OfflineActionCard app={app} stage={<OfflineActionArt scene="sync" phase="rest" />}>
        <ItemChip title={title} />
        <SyncQuestion
          title={`Sync “${title}” to Your Account?`}
          message="It moves into your account, where it is backed up and opens on your other devices, and leaves this browser."
          confirmLabel={`Sync ${capitalised(noun)}`}
          named={step.named}
          own={step.own}
          client={client}
          onSync={(offered) =>
            run('sync', step.item, {
              offered,
              to: offered.folder ? `${offered.folder.name}, in ${step.own}` : step.own,
            })
          }
          onCancel={cancel}
        />
      </OfflineActionCard>
    );
  if (step.kind === 'ask') {
    const copy = askCopy(step.action, noun, title);
    return (
      <OfflineActionCard app={app} stage={<OfflineActionArt scene={step.action} phase="rest" />}>
        <ItemChip title={title} />
        <h1 className="text-lg font-semibold text-balance text-slate-900 dark:text-slate-100">
          {copy.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-slate-600 dark:text-slate-400">
          {copy.message}
        </p>
        <div className={ACTIONS}>
          <Button size="md" variant="secondary" className={ACTION_BUTTON} onClick={cancel}>
            Cancel
          </Button>
          <Button size="md" className={ACTION_BUTTON} onClick={() => run(step.action, step.item)}>
            {copy.confirmLabel}
          </Button>
        </div>
      </OfflineActionCard>
    );
  }
  return (
    <OfflineActionCard app={app} compact stage={<OfflineActionArt scene="move" phase="rest" />}>
      <FolderPicker item={step.item} folders={step.folders} run={run} cancel={cancel} />
    </OfflineActionCard>
  );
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
  run: Run;
  cancel: () => void;
}) {
  const [folder, setFolder] = useState<string | null>(item.folderId ?? null);
  const title = named(item);
  const rows = folderRows(folders);
  // Offline's root, or a folder gone since, by Offline's own name.
  const nameOf = (id: string | null) =>
    rows.find((r) => r.folder.id === id)?.folder.name ?? 'Offline';
  const choice = (id: string | null, name: string, depth: number) => {
    const chosen = folder === id;
    return (
      <label
        key={id ?? 'root'}
        data-chosen={chosen ? '' : undefined}
        className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg pr-3 text-left text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
          chosen
            ? 'bg-brand-50 font-medium text-brand-800 dark:bg-brand-950/60 dark:text-brand-200'
            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
        }`}
        style={{ paddingLeft: `${0.5 + depth}rem` }}
      >
        <input
          type="radio"
          name="offline-folder"
          className="sr-only"
          checked={chosen}
          onChange={() => setFolder(id)}
        />
        <FolderGlyph at={id === null ? 'browser' : 'folder'} chosen={chosen} />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {chosen ? <ChosenGlyph /> : null}
      </label>
    );
  };
  return (
    <>
      <ItemChip title={title} />
      <h1 className="text-lg font-semibold text-balance text-slate-900 dark:text-slate-100">
        {`Move “${title}” to a Folder`}
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Offline’s folders in this browser.
      </p>
      <fieldset className="mt-4 flex max-h-64 w-full flex-col gap-0.5 overflow-y-auto rounded-xl border border-slate-200 p-1 dark:border-slate-700">
        <legend className="sr-only">Folder</legend>
        {choice(null, 'Offline', 0)}
        {rows.map(({ folder: f, depth }) => choice(f.id, f.name, depth + 1))}
      </fieldset>
      <div className={ACTIONS}>
        <Button size="md" variant="secondary" className={ACTION_BUTTON} onClick={cancel}>
          Cancel
        </Button>
        <Button
          size="md"
          className={ACTION_BUTTON}
          onClick={() => run('move', item, { folderId: folder, to: nameOf(folder) })}
        >
          Move
        </Button>
      </div>
    </>
  );
}

function ChosenGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0 text-brand-700 dark:text-brand-300"
    >
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}
