'use client';

// Choose a File (liveworkspace/docs/specs/004-index/linked-files.md "Placing one"): the person's newest files, and Find a
// File searching every one they can open by name. Embed File's chooser kept to files: the same field, rows and ink, with a
// file's own picture where an app's logo would be. One press chooses.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  FILE_APP,
  type IndexClient,
  type Item,
  type ItemListQuery,
} from '@liveworkspace/index-client';
import { fileOf, fileTypeLine } from '@liveworkspace/files';
import {
  linkedFileFact,
  linkedFileOf,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import { useReturnCount } from '@liveworkspace/explorer/return-to-tab';
import { Button, CompactEmptyState, lucideGlyph, relativeSince } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { imagePickerHeroArt } from '@liveworkspace/ui/dialog-hero-art/image-picker';
import { lucideClock, lucideRefreshCw, lucideSearch } from '@liveworkspace/icons/lucide';
import { CONNECT_DEFAULT_INK, inkStyle } from '../connect/ConnectPicker';
import { RowEnd } from '../connect/ConnectRow';
import { Dialog } from '../dialogs/Dialog';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { linkedFileReads } from './linked-file-reads';
import { linkedFileWords as words } from './linked-file-words';
import { Sign } from './LinkedFileElement';
import { useLinkedThumb } from './useLinkedFile';

const SearchGlyph = lucideGlyph(lucideSearch, 15);
const ClockGlyph = lucideGlyph(lucideClock, 20);
const RetryGlyph = lucideGlyph(lucideRefreshCw, 14);

const SHOWN_MAX = 40;
const SEARCH_SETTLE_MS = 250;
// Under this many characters the newest files are filtered instead.
const SEARCH_MIN = 2;

type Files = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; items: Item[] };

/** The newest files, or those a search finds, read again quietly on a return to the page: what is listed stays until the
 *  answer lands. */
function useFiles(client: Pick<IndexClient, 'listItems'>, query: string) {
  const [attempt, setAttempt] = useState(0);
  const key = `${query}\n${attempt}`;
  const [answer, setAnswer] = useState<{ key: string; files: Files } | null>(null);
  const clientRef = useRef(client);
  useLayoutEffect(() => {
    clientRef.current = client;
  });
  const returns = useReturnCount();
  useEffect(() => {
    const abort = new AbortController();
    const list = (more: ItemListQuery) =>
      clientRef.current
        .listItems({ apps: [FILE_APP], limit: SHOWN_MAX, ...more }, { signal: abort.signal })
        .then(({ items }) => items.filter((item) => fileOf(item) && !item.archivedAt));
    const read = () =>
      (query
        ? list({ view: 'search', q: query })
        : // Those they opened, then the rest of theirs: one just uploaded was never opened.
          Promise.all([list({ view: 'recent' }), list({})]).then(([opened, all]) => {
            const seen = new Set(opened.map((item) => item.id));
            return [...opened, ...all.filter((item) => !seen.has(item.id))].slice(0, SHOWN_MAX);
          })
      ).then(
        (items) => {
          if (abort.signal.aborted) return;
          setAnswer({ key, files: { state: 'ready', items } });
        },
        () => {
          if (abort.signal.aborted) return;
          setAnswer((had) =>
            had?.key === key && had.files.state === 'ready'
              ? had
              : { key, files: { state: 'failed' } },
          );
        },
      );
    const timer = setTimeout(() => void read(), query ? SEARCH_SETTLE_MS : 0);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [key, query, returns]);
  const files: Files = answer?.key === key ? answer.files : { state: 'loading' };
  return { files, retry: () => setAttempt((n) => n + 1) };
}

export type LinkedFileChooserProps = {
  client: Pick<IndexClient, 'listItems'>;
  // Whether it changes a file already here.
  replacing: boolean;
  // The instant "2 hours ago" is measured from: when it opened, unless given.
  now?: number;
  onChoose: (file: LinkedFile) => void;
  onClose: () => void;
};

export function LinkedFileChooser({
  client,
  replacing,
  now: nowGiven,
  onChoose,
  onClose,
}: LinkedFileChooserProps) {
  const titleId = useId();
  const [openedAt] = useState(() => Date.now());
  const now = nowGiven ?? openedAt;
  const [typed, setTyped] = useState('');
  const query = typed.trim();
  const searching = query.length >= SEARCH_MIN;
  const { files, retry } = useFiles(client, searching ? query : '');
  const items =
    files.state !== 'ready'
      ? []
      : searching
        ? files.items
        : files.items.filter((i) => i.title.toLowerCase().includes(query.toLowerCase()));

  const choose = (item: Item) => {
    const file = fileOf(item);
    const linked = file && linkedFileOf({ ...file, id: item.id, name: item.title });
    if (!linked) return;
    // Drawn at once, with no ask of its own first.
    linkedFileReads.know(item);
    onChoose(linked);
    onClose();
  };

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="lg" className="max-h-[90vh]">
      <HeroDialogHeader
        art={imagePickerHeroArt}
        titleId={titleId}
        title={replacing ? words.replaceTitle : words.chooserTitle}
        subtitle={words.chooserLine}
        help={workbenchHelp('uploadedFiles')}
        onClose={onClose}
      />
      <div
        data-linked-file-chooser=""
        className={`flex min-h-[22rem] flex-1 flex-col overflow-y-auto px-6 pb-6 pt-4 text-[var(--cp-text)] ${CONNECT_DEFAULT_INK}`}
        style={inkStyle(undefined)}
      >
        <label className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[var(--cp-border)] bg-[var(--cp-surface)] px-3 text-[var(--cp-muted)] focus-within:ring-2 focus-within:ring-[var(--cp-accent)]">
          <SearchGlyph />
          <input
            aria-label={words.find}
            placeholder="Find a file by name"
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--cp-text)] outline-none placeholder:text-[var(--cp-muted)]"
          />
          {searching && files.state === 'loading' ? (
            <span
              role="status"
              aria-label="Searching"
              className="size-2 shrink-0 animate-pulse rounded-full bg-[var(--cp-muted)] motion-reduce:animate-none"
            />
          ) : null}
        </label>
        <h3 className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wider text-[var(--cp-muted)]">
          {searching ? words.found : words.recent}
        </h3>
        {files.state === 'loading' ? (
          <Skeleton />
        ) : files.state === 'failed' ? (
          <CompactEmptyState
            role="status"
            className="py-8"
            ink={{ text: 'var(--cp-text)', muted: 'var(--cp-muted)' }}
            icon={<ClockGlyph />}
            title="Your files did not load"
            description="Check your connection and try again."
            action={
              <Button variant="secondary" size="sm" onClick={retry}>
                <RetryGlyph />
                Try Again
              </Button>
            }
          />
        ) : items.length === 0 ? (
          <CompactEmptyState
            role="status"
            className="py-8"
            ink={{ text: 'var(--cp-text)', muted: 'var(--cp-muted)' }}
            icon={query ? <SearchGlyph /> : <ClockGlyph />}
            title={query ? `No file matches “${query}”` : 'No files yet'}
            description={
              query ? 'Try another word.' : 'Upload files in the Explorer, and they show here.'
            }
          />
        ) : (
          <ul
            aria-label={searching ? 'Found files' : 'Recent files'}
            className="-mx-2.5 flex flex-col"
          >
            {items.map((item) => (
              <Row key={item.id} item={item} now={now} onPress={() => choose(item)} />
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-label="Loading your files" className="flex flex-col gap-1 py-1">
      {[62, 44, 54, 38, 50].map((width) => (
        <div key={width} className="flex items-center gap-3 py-2">
          <span className="h-9 w-12 shrink-0 animate-pulse rounded-lg bg-[var(--cp-column)] motion-reduce:animate-none" />
          <span
            className="h-3 animate-pulse rounded bg-[var(--cp-column)] motion-reduce:animate-none"
            style={{ width: `${width}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function Row({ item, now, onPress }: { item: Item; now: number; onPress: () => void }) {
  const file = fileOf(item)!;
  const thumb = useLinkedThumb(item.id, file.thumb);
  const fact = linkedFileFact(file);
  const when = relativeSince(item.lastOpenedAt ?? item.updatedAt, now);
  return (
    <li>
      <button
        type="button"
        data-linked-file-row={item.id}
        onClick={onPress}
        className="group flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition-colors duration-micro hover:bg-[var(--cp-hover)] focus-visible:ring-2 focus-visible:ring-[var(--cp-accent)] motion-reduce:transition-none"
      >
        <span
          aria-hidden
          className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--cp-border)] bg-[var(--cp-surface)] text-[var(--cp-muted)]"
        >
          {thumb ? (
            <img
              src={thumb}
              alt=""
              draggable={false}
              decoding="async"
              className={`size-full object-cover ${file.group === 'pdf' ? 'object-top' : ''}`}
            />
          ) : (
            <Sign file={{ name: item.title, group: file.group }} size={18} />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] font-medium text-[var(--cp-text)]">
            {item.title}
          </span>
          <span className="truncate text-[12px] text-[var(--cp-muted)]">
            {[fileTypeLine(item.title, file.group), fact, when].filter(Boolean).join(' · ')}
          </span>
        </span>
        <RowEnd kind="open" busyLabel="" />
      </button>
    </li>
  );
}
