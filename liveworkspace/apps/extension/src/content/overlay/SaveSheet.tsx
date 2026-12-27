// Where a capture, a clip or a new card goes (extension.md "Capture"): the kind of place, the place itself (the
// last one used for that kind first), a note, an AI summary the person can edit or turn off, and the page's link,
// which always goes. Save sends it and hands the result back for the toast.
import { Switch } from '../../options/Switch';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import type { AskContext } from '../../background/ask';
import type { Place, PlaceKind, SendPayload, SendResult } from '../../shared/places';
import { RpcError } from '../../shared/rpc';
import { readSettings, writeSettings } from '../../shared/settings';
import type { Appearance } from '../../shared/types';
import { AppIcon } from '../../ui/AppIcon';
import { Button } from '../../ui/Button';
import { useDebounced, useEnterWhenFound, useLoad } from '../../ui/hooks';
import { rpc } from '../../ui/rpc';
import { Failed } from '../../ui/SignedOut';
import { ChevronDownIcon, LinkIcon, QuoteIcon, SearchIcon, SparklesIcon } from './icons';
import { intentOf, moveIndex, trapTab } from './keys';
import { HelpClose } from '../../ui/HelpClose';
import { HELP } from '../../shared/help';
import {
  buildPayload,
  KINDS,
  kindInfo,
  placeLabel,
  rememberedPlace,
  rememberPlace,
  samePlace,
  saveLabel,
  startingPlace,
} from './payload';

export type SheetMode = 'capture' | 'clip' | 'card';

const HEADINGS: Record<SheetMode, string> = {
  capture: 'Save This Capture To',
  clip: 'Clip This To',
  card: 'Make a Card From This Page',
};

type Props = {
  layout: 'tray' | 'modal';
  mode: SheetMode;
  appearance: Appearance;
  page: AskContext;
  quote?: string | null;
  initialKind?: PlaceKind;
  /** The marked-up picture, read when Save is pressed. */
  getImage?: () => SendPayload['image'];
  /** Capture's markup tools, beside the sheet in the tray. */
  aside?: ReactNode;
  onClose: () => void;
  onSaved: (result: SendResult, place: Place) => void;
};

export function SaveSheet({
  layout,
  mode,
  page,
  quote = null,
  initialKind = 'card',
  getImage,
  aside,
  onClose,
  onSaved,
}: Props) {
  const [kind, setKind] = useState<PlaceKind>(initialKind);
  // The place the person picked; until they do, the kind's starting place.
  const [chosen, setChosen] = useState<Place | null>(null);
  const [noteText, setNote] = useState('');
  const [withSummary, setWithSummary] = useState(true);
  // The summary is asked for once, the first time it is on; turning it off keeps the words for turning it back on.
  const [asked, setAsked] = useState(true);
  const written = useLoad(
    () =>
      asked
        ? rpc.summarise({ title: page.title, url: page.url, text: page.text })
        : Promise.resolve(null),
    [asked],
  );
  const [edited, setEdited] = useState<string | null>(null);
  const summary = edited ?? written.data ?? null;
  const summaryState = written.loading ? 'writing' : written.error ? 'failed' : 'idle';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settings = useLoad(() => readSettings(), []);
  const places = useLoad(() => rpc.places({ kind }), [kind]);
  const signedOut = places.error?.code === 'signed_out';
  // The last kind's places are still held when this kind's can't be read: never offered under it.
  const offered = (places.data ?? []).filter((p) => p.kind === kind);

  // The kind's starting place: the one last used for it, else the first on offer.
  const ready = !places.loading && settings.data !== undefined;
  const place =
    chosen?.kind === kind
      ? chosen
      : ready
        ? startingPlace(rememberedPlace(kind, settings.data?.lastPlaces ?? {}), offered)
        : null;

  const save = async () => {
    if (!place || busy) return;
    setBusy(true);
    setError(null);
    try {
      const payload = buildPayload({
        title: page.title,
        url: page.url,
        quote,
        note: noteText,
        summary,
        withSummary,
        image: getImage?.() ?? null,
      });
      const result = await rpc.send({ place, payload });
      const held = await readSettings();
      await writeSettings({ lastPlaces: rememberPlace(held.lastPlaces, place) });
      onSaved(result, place);
    } catch (e) {
      setBusy(false);
      setError(
        e instanceof RpcError && e.code === 'signed_out'
          ? 'Sign in to liveworkspace to save.'
          : e instanceof RpcError && e.code === 'offline'
            ? 'You look to be offline. Try again in a moment.'
            : `It could not be saved to ${place.title}. Try again.`,
      );
    }
  };

  const dialog = useRef<HTMLDivElement>(null);
  const noteField = useRef<HTMLTextAreaElement>(null);
  // The modal takes focus at its note, so typing starts there and Ctrl or Cmd Enter saves at once.
  useEffect(() => {
    if (layout === 'modal') noteField.current?.focus();
  }, [layout]);

  const onKeyDown = (e: KeyboardEvent) => {
    // An input method's Escape drops a word in the note, never the sheet and what is typed in it.
    if (isComposingKey(e)) return;
    if (layout === 'modal') {
      if (
        trapTab(
          e,
          dialog.current as HTMLElement,
          (dialog.current?.getRootNode() as Document | ShadowRoot | null)?.activeElement ?? null,
        )
      )
        return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
    }
    // Ctrl or Cmd Enter saves from anywhere in the sheet.
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void save();
    }
  };

  const info = kindInfo(kind);
  const tray = layout === 'tray';

  const where = (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{HEADINGS[mode]}</h2>
        <span className="flex-1" />
        <HelpClose help={HELP.capture} onClose={onClose} side="bottom-end" />
      </div>
      <div role="radiogroup" aria-label="Kind of place" className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            role="radio"
            aria-checked={k.kind === kind}
            onClick={() => {
              setKind(k.kind);
              setChosen(null);
            }}
            className={`inline-flex h-9 items-center gap-2 rounded-lg border px-2.5 text-[13px] font-semibold transition-colors ${
              k.kind === kind
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <AppIcon app={k.app} size={18} />
            {k.label}
          </button>
        ))}
      </div>
      {signedOut ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-[13px] text-slate-700 dark:border-slate-700 dark:text-slate-300">
          <span className="flex-1">Sign in to liveworkspace in this browser to save here.</span>
          <Button tone="primary" size="sm" onClick={() => void rpc.signIn()}>
            Sign In
          </Button>
        </div>
      ) : places.error && !offered.length && !place ? (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-[13px] text-slate-700 dark:border-slate-700 dark:text-slate-300">
          <span className="flex-1">Your {info.plural} didn’t load.</span>
          <Button size="sm" onClick={places.reload}>
            Try Again
          </Button>
        </div>
      ) : (
        <PlacePicker
          kind={kind}
          place={place}
          loading={!ready && !place}
          empty={ready && !offered.length && !place}
          up={tray}
          onPick={setChosen}
        />
      )}
      {quote && (
        <blockquote className="flex gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
          <QuoteIcon className="mt-0.5 text-slate-400" />
          <span className="line-clamp-3">{quote}</span>
        </blockquote>
      )}
      <textarea
        ref={noteField}
        value={noteText}
        onChange={(e) => setNote(e.target.value)}
        rows={tray ? 1 : 2}
        aria-label="Note"
        placeholder="Add a note"
        className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 outline-none placeholder:text-slate-500 focus:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-slate-200"
      />
    </div>
  );

  const finish = (
    <div
      className={`flex flex-col gap-2.5 ${tray ? 'w-[250px] shrink-0 border-l border-slate-200 pl-3.5 dark:border-slate-700' : ''}`}
    >
      <div className="flex items-center gap-2">
        <span className="text-slate-700 dark:text-slate-300">
          <SparklesIcon size={14} />
        </span>
        <span
          id="lw-summary-label"
          className="flex-1 text-[13px] font-semibold text-slate-900 dark:text-slate-100"
        >
          Add an AI Summary
        </span>
        <Switch
          on={withSummary}
          labelledBy="lw-summary-label"
          onChange={(on) => {
            setWithSummary(on);
            if (on) setAsked(true);
          }}
        />
      </div>
      {withSummary &&
        (summaryState === 'writing' ? (
          <div className="h-[76px] animate-shimmer rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-400">
            Writing a summary of this page…
          </div>
        ) : summaryState === 'failed' ? (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span className="flex-1">The summary could not be written.</span>
            <Button size="sm" tone="quiet" onClick={written.reload}>
              Try Again
            </Button>
          </div>
        ) : (
          <textarea
            value={summary ?? ''}
            onChange={(e) => setEdited(e.target.value)}
            rows={3}
            aria-label="AI summary"
            className="w-full resize-none rounded-lg border border-transparent bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700 outline-none focus:border-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:focus:border-slate-200"
          />
        ))}
      <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
        <LinkIcon size={12} />
        <span className="truncate">
          Includes the link to{' '}
          <span className="font-medium text-slate-800 dark:text-slate-200">{hostOf(page.url)}</span>
        </span>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      <Button
        tone="primary"
        size="lg"
        disabled={!place || busy}
        onClick={() => void save()}
        className="mt-auto h-[42px] w-full"
      >
        <span className="truncate">{busy ? 'Saving…' : saveLabel(place)}</span>
      </Button>
      <p className="sr-only">{info.lands}</p>
    </div>
  );

  if (tray)
    return (
      <div className="flex gap-3.5" onKeyDown={onKeyDown}>
        {aside}
        {where}
        {finish}
      </div>
    );

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={HEADINGS[mode]}
      onKeyDown={onKeyDown}
      className="flex max-h-[calc(100vh-32px)] w-[min(640px,100%)] animate-rise flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-[0_40px_80px_-20px_rgba(15,23,42,0.55)] ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10"
    >
      {where}
      {finish}
    </div>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'this page';
  }
};

type PickerProps = {
  kind: PlaceKind;
  place: Place | null;
  loading: boolean;
  empty: boolean;
  up: boolean;
  onPick: (place: Place) => void;
};

/** The place, as a button that opens a searchable list of the kind's places. */
function PlacePicker({ kind, place, loading, empty, up, onPick }: PickerProps) {
  const info = kindInfo(kind);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={loading || empty}
        onClick={() => setOpen((o) => !o)}
        className="flex h-[54px] w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 text-left transition-colors hover:bg-slate-50 disabled:cursor-default dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
      >
        <AppIcon app={info.app} size={28} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            {loading
              ? `Finding your ${info.plural}…`
              : place
                ? placeLabel(place)
                : empty
                  ? `No ${info.plural} to save to yet`
                  : `Choose a ${info.label.toLowerCase()}`}
          </span>
          <span className="block truncate text-xs text-slate-600 dark:text-slate-400">
            {info.lands}
          </span>
        </span>
        {!empty && <ChevronDownIcon className="text-slate-500" />}
      </button>
      {open && (
        <PlaceList
          kind={kind}
          current={place}
          up={up}
          onPick={(p) => {
            onPick(p);
            setOpen(false);
            button.current?.focus();
          }}
          onClose={() => {
            setOpen(false);
            button.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function PlaceList({
  kind,
  current,
  up,
  onPick,
  onClose,
}: {
  kind: PlaceKind;
  current: Place | null;
  up: boolean;
  onPick: (p: Place) => void;
  onClose: () => void;
}) {
  const info = kindInfo(kind);
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim(), 140);
  const found = useLoad(() => rpc.places({ kind, q: q || undefined }), [kind, q]);
  const list = found.error ? [] : (found.data ?? []);
  // The highlighted row starts at the top for each search.
  const [pick, setPick] = useState({ q, active: 0 });
  const active = pick.q === q ? pick.active : 0;
  const setActive = (next: (a: number) => number) => setPick({ q, active: next(active) });
  const enter = useEnterWhenFound(
    { words: query.trim(), settled: q, loading: found.loading },
    () => {
      if (list[0]) onPick(list[0]);
    },
  );
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);

  const onKeyDown = (e: KeyboardEvent) => {
    const intent = intentOf(e.nativeEvent);
    if (intent) enter.drop();
    if (intent === 'close') {
      // Escape closes the list, not the whole sheet.
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (intent === 'insert') {
      e.preventDefault();
      const pick = list[active];
      if (enter.waiting) enter.ask(null);
      else if (pick) onPick(pick);
    } else if (intent && intent !== 'open') {
      e.preventDefault();
      setActive((a) => moveIndex(a, intent, list.length));
    }
  };

  return (
    <div
      className={`absolute right-0 left-0 z-10 overflow-hidden rounded-xl bg-white shadow-[0_20px_40px_-12px_rgba(15,23,42,0.45)] ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700 ${up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}
      onKeyDown={onKeyDown}
    >
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 dark:border-slate-700">
        <SearchIcon size={14} className="text-slate-500" />
        <input
          ref={input}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          role="combobox"
          aria-expanded="true"
          aria-controls="lw-place-list"
          aria-activedescendant={list.length ? `lw-place-${active}` : undefined}
          aria-label={`Find a ${info.label.toLowerCase()}`}
          placeholder={`Find in your ${info.plural}`}
          className="h-10 min-w-0 flex-1 bg-transparent text-[13px] text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
      </div>
      <div
        id="lw-place-list"
        role="listbox"
        aria-label={`Your ${info.plural}`}
        className="max-h-60 overflow-y-auto p-1.5"
      >
        {found.loading && !list.length ? (
          <p className="px-2.5 py-2 text-xs text-slate-600 dark:text-slate-400">Looking…</p>
        ) : found.error ? (
          <Failed message={`Your ${info.plural} didn’t load.`} onRetry={found.reload} />
        ) : !list.length ? (
          <p className="px-2.5 py-2 text-xs text-slate-600 dark:text-slate-400">
            {q ? `No ${info.plural} match “${q}”.` : `No ${info.plural} yet.`}
          </p>
        ) : (
          list.map((p, i) => (
            <div
              key={`${p.itemId}:${p.part ?? ''}`}
              id={`lw-place-${i}`}
              role="option"
              aria-selected={samePlace(p, current)}
              onMouseMove={() => i !== active && setActive(() => i)}
              onClick={() => onPick(p)}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${i === active ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
            >
              <AppIcon app={info.app} size={20} />
              <span className="min-w-0 flex-1 truncate text-[13px] text-slate-900 dark:text-slate-100">
                <span className="font-semibold">{p.title}</span>
                {p.partName && (
                  <span className="text-slate-600 dark:text-slate-400"> › {p.partName}</span>
                )}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
