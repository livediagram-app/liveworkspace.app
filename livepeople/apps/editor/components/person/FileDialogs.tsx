'use client';

// Connecting a file from another app, or making one. The person's file keeps only which it is.
import { useSharedSpace } from '@liveworkspace/workbench/hooks/collab/useSharedSpace';
import type { ConnectedFile } from '@livepeople/people';
import { CONNECTED_APPS } from '@livepeople/people';
import {
  BESIDE_KINDS,
  BESIDE_KIND_IDS,
  type BesideKindId,
  type Item,
} from '@liveworkspace/index-client';
import { BrandMark } from '@liveworkspace/brand';
import { Spinner } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/workbench/components/primitives/SearchInput';
import { ConnectRow } from '@liveworkspace/workbench/components/connect/ConnectRow';
import { useRecentFiles } from '@liveworkspace/workbench/components/connect/useRecentFiles';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useEffect, useId, useState } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { track } from '@/lib/telemetry';
import { Press, Quiet } from './bits';
import { firstName, usePersonPage } from './context';
import { FormHead } from './Form';
import { connectFileHeroArt } from '@liveworkspace/ui/dialog-hero-art/connect-file';
import { createFileHeroArt } from './hero-art';
import * as Icon from './icons';

const connectable = (item: Item) =>
  (CONNECTED_APPS as readonly string[]).includes(item.app) && !item.sharedVia;

/** Every file the search finds, or null while nothing is typed. */
function useFound(query: string): { found: Item[] | 'failed' | null; retry: () => void } {
  const [found, setFound] = useState<{ query: string; items: Item[] | 'failed' } | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!query) return;
    const stop = new AbortController();
    const timer = window.setTimeout(() => {
      indexClient
        .listItems({ view: 'search', q: query, limit: 40 }, { signal: stop.signal })
        .then((page) => setFound({ query, items: page.items }))
        .catch(() => !stop.signal.aborted && setFound({ query, items: 'failed' }));
    }, 200);
    return () => {
      window.clearTimeout(timer);
      stop.abort();
    };
  }, [query, tries]);
  return {
    found: query && found?.query === query ? found.items : null,
    retry: () => {
      setFound(null);
      setTries((n) => n + 1);
    },
  };
}

export function ConnectDialog({ onClose }: { onClose: () => void }) {
  const { person, change, open } = usePersonPage();
  const titleId = useId();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [now] = useState(Date.now);
  const query = typed.trim();
  const recent = useRecentFiles(indexClient, person.id);
  const { found, retry } = useFound(query);
  const items = query
    ? found
    : recent.state === 'ready'
      ? recent.items
      : recent.state === 'failed'
        ? 'failed'
        : null;
  const has = new Set(person.files.map((f) => f.itemId));
  const connect = async (item: Item) => {
    setBusy(item.id);
    const done = await change<ConnectedFile>('POST', 'files', { app: item.app, itemId: item.id });
    setBusy(null);
    if (done) track('File', 'Added', 'Connected');
  };
  const shown = Array.isArray(items) ? items.filter(connectable) : [];
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Connect a File"
        art={connectFileHeroArt}
        help="files"
        subtitle={`Keep it with ${firstName(person.name)}. Who can open it doesn’t change.`}
        onClose={onClose}
      />
      <div className="px-6 pt-5 pb-3 max-sm:px-4">
        <SearchInput
          value={typed}
          onChange={setTyped}
          size="lg"
          placeholder="Search every app"
          ariaLabel="Search files"
          clearAriaLabel="Clear search"
          clearDescription="Shows recent files again."
          autoFocus
        />
      </div>
      <div className="min-h-64 flex-1 overflow-y-auto px-4 pb-5" aria-busy={items === null}>
        {items === null ? (
          <div className="flex h-40 items-center justify-center">
            <Spinner />
          </div>
        ) : items === 'failed' ? (
          <div className="flex flex-col items-center gap-3 p-8">
            <Quiet>Your files didn’t load.</Quiet>
            <Press look="plain" onClick={() => (query ? retry() : recent.retry())}>
              Try Again
            </Press>
          </div>
        ) : shown.length === 0 ? (
          <Quiet className="p-8 text-center">
            {query ? `Nothing called “${query}”.` : 'Nothing recent. Search for it, or create one.'}
          </Quiet>
        ) : (
          <ul>
            {shown.map((item) => (
              <li key={item.id}>
                <ConnectRow
                  item={item}
                  now={now}
                  error={null}
                  state={{
                    kind: has.has(item.id)
                      ? 'connected'
                      : busy === item.id
                        ? 'busy'
                        : busy
                          ? 'waiting'
                          : 'open',
                  }}
                  onPress={() => void connect(item)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
      <footer className="flex items-center justify-between gap-3 border-t border-edge px-6 py-3.5 max-sm:px-4">
        <Press look="text" onClick={() => open({ kind: 'create-file' })}>
          <Icon.Plus />
          Create New File
        </Press>
        <Press look="plain" onClick={onClose}>
          Done
        </Press>
      </footer>
    </Dialog>
  );
}

/** A new file in another app, made where this person is kept and connected here. */
export function CreateFileDialog({ onClose }: { onClose: () => void }) {
  const { person, as, change, open } = usePersonPage();
  const shared = useSharedSpace(person.teamId) !== null;
  const toast = useToast();
  const titleId = useId();
  const [making, setMaking] = useState<BesideKindId | null>(null);
  const make = async (kind: BesideKindId) => {
    setMaking(kind);
    try {
      const { grant } = await indexClient.grant(
        person.id,
        as.shareCode ? { code: as.shareCode, password: as.password ?? null } : null,
      );
      // The platform's own way to make a file beside another. Its connection is for tabs, which a person has none of.
      const made = await indexClient.makeBeside(
        person.id,
        { kind, tabId: crypto.randomUUID() },
        grant,
      );
      await indexClient.takeBackConnection(made.connection.id, grant).catch(() => {});
      const done = await change('POST', 'files', {
        app: BESIDE_KINDS[kind].app,
        itemId: made.connection.itemId,
      });
      if (!done) return;
      track('File', 'Created', 'Created');
      toast.success(`${BESIDE_KINDS[kind].label} created`);
      onClose();
    } catch {
      toast.error('That didn’t get made. Try again in a moment.');
    } finally {
      setMaking(null);
    }
  };
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" phoneSheet="tall">
      <FormHead
        titleId={titleId}
        title="Create a File"
        art={createFileHeroArt}
        help="files"
        subtitle={
          shared
            ? 'It is made in the same space, so everyone in it can open it.'
            : 'It is made in your own space, where only you can open it.'
        }
        onClose={onClose}
      />
      <ul className="grid gap-2 overflow-y-auto p-6 max-sm:p-4 sm:grid-cols-2">
        {BESIDE_KIND_IDS.map((id) => {
          const { app, label, hint } = BESIDE_KINDS[id];
          return (
            <li key={id}>
              <button
                type="button"
                disabled={making !== null}
                onClick={() => void make(id)}
                className="flex min-h-[68px] w-full cursor-pointer items-center gap-3 rounded-xl border border-edge px-4 py-3 text-left hover:bg-inner focus-visible:outline-2 focus-visible:outline-own-ink disabled:cursor-default disabled:opacity-60"
              >
                <BrandMark app={app} className="size-8 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-ink">{label}</span>
                  <span className="block text-[13px] text-muted">{hint}</span>
                </span>
                {making === id ? <Spinner /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <footer className="flex items-center justify-between gap-3 border-t border-edge px-6 py-3.5 max-sm:px-4">
        <Press look="text" onClick={() => open({ kind: 'connect' })}>
          Connect One You Have
        </Press>
        <Press look="plain" onClick={onClose}>
          Cancel
        </Press>
      </footer>
    </Dialog>
  );
}
