'use client';

// A file somebody shared by link (one-explorer.md "A file's own address"): the viewer over an empty page, for anyone with the
// link, an account or not. A password or a sign-in rule is asked first, as every share page asks it, and a link that is off
// says so and nothing of the file.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ExplorerHelp } from '@liveworkspace/explorer/help';
import { LazyFileViewer, type ViewerFile } from '@liveworkspace/file-viewer';
import { fileOf } from '@liveworkspace/files';
import { createFilesClient } from '@liveworkspace/files/client';
import {
  createIndexClient,
  FILE_KIND,
  IndexError,
  type Item,
  type Level,
} from '@liveworkspace/index-client';
import { buttonClassName, Spinner } from '@liveworkspace/ui';
import { SharePasswordGate } from '@liveworkspace/workbench/components/dialogs/SharePasswordGate';
import { restrictedWords } from '@liveworkspace/workbench/components/dialogs/ShareRestricted';
import {
  readLocalStorageSafe,
  removeLocalStorageSafe,
  writeLocalStorageSafe,
} from '@liveworkspace/workbench/lib/local-storage-safe';
import {
  SHARE_LIMITED_WORDS,
  shareRestrictionOf,
  type ShareRestriction,
} from '@liveworkspace/workbench/lib/share-restriction';
import { signInHref } from '@/lib/accounts';
import { fileShareCodeOf } from '@/lib/explorer/file-address';
import { workspaceIdentity, workspaceToken } from '@/lib/explorer/token';
import { Footer } from '../Footer';
import { Header } from '../Header';

const index = createIndexClient({ getToken: workspaceToken });
const files = createFilesClient({ getToken: workspaceToken });
const noChange = () => () => {};
// The password a link took, kept in this browser as every share page keeps one (livediagram's share-password.md
// "Remembered per link"), so opening it again doesn't ask.
const passwordKey = (code: string) => `liveworkspace:share-password:${code}`;

export type SharedFile =
  | { kind: 'loading' }
  | { kind: 'ready'; item: Item; level: Level; password: string | null }
  | { kind: 'password'; invalid: boolean; changed?: boolean }
  | { kind: 'restricted'; restriction: ShareRestriction }
  | { kind: 'missing' }
  | { kind: 'failed'; limited: boolean };

const remembered = (code: string) => readLocalStorageSafe(passwordKey(code));

/** What a link opens, or why it doesn't. */
export async function readSharedFile(
  code: string,
  password: string | null,
  client: Pick<typeof index, 'resolveShare'> = index,
): Promise<SharedFile> {
  try {
    const { item, level } = await client.resolveShare(code, password);
    return item.kind === FILE_KIND ? { kind: 'ready', item, level, password } : { kind: 'missing' };
  } catch (error) {
    if (!(error instanceof IndexError)) return { kind: 'failed', limited: false };
    if (error.code === 'password_required') return { kind: 'password', invalid: false };
    if (error.code === 'password_invalid') return { kind: 'password', invalid: password !== null };
    const restriction = shareRestrictionOf(error.code, error.domains);
    if (restriction) return { kind: 'restricted', restriction };
    if (error.status === 429) return { kind: 'failed', limited: true };
    return error.status >= 400 && error.status < 500
      ? { kind: 'missing' }
      : { kind: 'failed', limited: false };
  }
}

export function SharedFilePage() {
  const code = useSyncExternalStore(
    noChange,
    () => fileShareCodeOf(window.location.pathname),
    () => undefined,
  );
  const [read, setRead] = useState<SharedFile>({ kind: 'loading' });
  const state: SharedFile = code === null ? { kind: 'missing' } : read;
  const latest = useRef(0);
  const ask = useCallback(
    (typed: string | null) => {
      if (!code) return;
      const password = typed ?? remembered(code);
      const mine = ++latest.current;
      void readSharedFile(code, password).then((next) => {
        if (mine !== latest.current) return;
        if (next.kind === 'ready' && password) writeLocalStorageSafe(passwordKey(code), password);
        if (next.kind !== 'password' || !next.invalid) return setRead(next);
        // Refused, so never sent again. One this browser remembered was changed since: no mistake of the visitor's.
        removeLocalStorageSafe(passwordKey(code));
        setRead(typed ? next : { kind: 'password', invalid: false, changed: true });
      });
    },
    [code],
  );
  useEffect(() => {
    ask(null);
  }, [ask]);

  if (state.kind === 'ready' && code) return <Viewer code={code} {...state} />;
  return (
    <div
      data-shared-file={state.kind}
      className="flex min-h-dvh flex-col bg-slate-50 dark:bg-slate-950"
    >
      <Header />
      <main className="relative flex min-h-[28rem] flex-1 flex-col items-center justify-center px-4 py-10">
        {state.kind === 'loading' || state.kind === 'ready' ? (
          <div role="status" aria-label="Opening the file" className="py-24 text-slate-500">
            <Spinner size={20} />
          </div>
        ) : state.kind === 'password' ? (
          <SharePasswordGate
            noun="file"
            invalid={state.invalid}
            changed={state.changed}
            ownerName={null}
            onSubmit={(password) => ask(password)}
          />
        ) : state.kind === 'restricted' ? (
          <Restricted restriction={state.restriction} />
        ) : state.kind === 'missing' ? (
          <Said
            title="File Not Found"
            text="This link is off, or the file was deleted. Ask whoever sent it for a new link."
          />
        ) : (
          <Said
            title={state.limited ? 'Try Again Shortly' : 'Couldn’t Open the File'}
            text={
              state.limited
                ? SHARE_LIMITED_WORDS.message
                : 'Something went wrong on the way. Check your connection and try again.'
            }
          >
            <button
              type="button"
              className={buttonClassName({ size: 'md', className: 'mt-6' })}
              onClick={() => {
                setRead({ kind: 'loading' });
                ask(null);
              }}
            >
              Try Again
            </button>
          </Said>
        )}
      </main>
      <Footer />
    </div>
  );
}

function Said({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="max-w-md text-center">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">{title}</h1>
      <p className="mt-3 text-[15px] text-pretty text-slate-600 dark:text-slate-300">{text}</p>
      {children}
    </div>
  );
}

function Restricted({ restriction }: { restriction: ShareRestriction }) {
  const { title, body } = restrictedWords('file', restriction, null);
  return (
    <Said title={title} text={body}>
      <a
        href={signInHref(window.location.pathname)}
        className={buttonClassName({ size: 'md', className: 'mt-6' })}
      >
        {restriction.reason === 'domain' ? 'Use Another Account' : 'Sign In'}
      </a>
    </Said>
  );
}

function Viewer({
  code,
  item,
  level,
  password,
}: {
  code: string;
  item: Item;
  level: Level;
  password: string | null;
}) {
  const shown = useMemo<ViewerFile[]>(
    () => [
      {
        id: item.id,
        name: item.title,
        file: fileOf(item)!,
        // Looked at here, whatever the link allows: changing it is the Explorer's, under Shared With Me.
        access: level === 'edit' ? 'edit' : 'view',
        addedAt: item.createdAt,
        share: { code, ...(password ? { password } : {}) },
      },
    ],
    [item, level, code, password],
  );
  useEffect(() => {
    document.title = `${item.title} · liveworkspace`;
  }, [item.title]);
  return (
    <LazyFileViewer
      files={shown}
      openId={item.id}
      client={files}
      help={<ExplorerHelp article="uploadedFiles" />}
      onMove={() => {}}
      // To where the link is kept, for an account; anyone else has nowhere of their own to go back to.
      onClose={() => {
        void workspaceIdentity().then((who) =>
          window.location.assign(who?.kind === 'account' ? '/explorer/shared' : '/'),
        );
      }}
      actions={{
        onCopyLink: () => void navigator.clipboard?.writeText(window.location.href).catch(() => {}),
      }}
    />
  );
}
