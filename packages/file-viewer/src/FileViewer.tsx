'use client';

// The full-screen file viewer every Explorer shares (liveworkspace/docs/specs/006-media/file-viewer.md): the image viewer's
// modal (@liveworkspace/ui/viewer-parts) holding the bars, which stay from file to file, and the view of the file shown,
// which puts its own tools in them (frame.ts). Loaded on its own (index.ts's LazyFileViewer).
import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import {
  ViewerArrow,
  ViewerModal,
  isTopViewer,
  swipeOf,
  useViewerKeys,
} from '@liveworkspace/ui/viewer-parts';
import { DetailsPanel, DetailsSheet } from './chrome/Details';
import { FileCard } from './chrome/FileCard';
import { FileStrip } from './chrome/FileStrip';
import { MoreMenu, type MenuEntry } from './chrome/MoreMenu';
import { TopBar } from './chrome/TopBar';
import { PhoneTool } from './chrome/controls';
import {
  DownloadIcon,
  InfoIcon,
  LinkIcon,
  MoveIcon,
  NewTabIcon,
  PencilIcon,
  ShareIcon,
  TrashIcon,
} from './chrome/glyphs';
import { warnFailed, type Failure } from './failure';
import {
  FrameContext,
  useLatest,
  type FileState,
  type Frame,
  type KeyHandler,
  type OpenedFacts,
} from './frame';
import { ImageView } from './image/ImageView';
import { useViewerLayout } from './layout';
import { AudioView } from './media/AudioView';
import { VideoView } from './media/VideoView';
import { PdfView } from './pdf/PdfView';
import { TextView } from './text/TextView';
import type { FileViewerProps, ViewerFile } from './types';
import { downloadWord } from './words';

/** How long a download that didn't start says so. */
const NOTICE_MS = 6_000;

const NO_FACTS: OpenedFacts = {};
const isFailure = (state: FileState): state is Failure => state !== 'opening' && state !== 'ready';

export function FileViewer({
  files,
  openId,
  client,
  onMove,
  onClose,
  help,
  actions,
  backCloses = false,
}: FileViewerProps) {
  const layout = useViewerLayout();
  const root = useRef<HTMLDivElement>(null);
  const at = files.findIndex((f) => f.id === openId);
  const file = files[at];

  // How the file shown is getting on, kept with its id: a late word about another is nothing.
  const [told, setTold] = useState<{ id: string; state: FileState; facts: OpenedFacts } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  const mine = told && told.id === file?.id ? told : null;
  const state = file?.file.group === 'other' ? 'ready' : (mine?.state ?? 'opening');
  const opened = mine?.facts ?? NO_FACTS;
  const why = isFailure(state) ? state : null;
  const asCard = why !== null || file?.file.group === 'other';

  const [menuOpen, setMenuOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [said, setSaid] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const [tools, setTools] = useState<HTMLElement | null>(null);
  const [lead, setLead] = useState<HTMLElement | null>(null);
  const [rail, setRail] = useState<HTMLElement | null>(null);
  const [sheets, setSheets] = useState<HTMLElement | null>(null);
  const [covered, setCovered] = useState(false);

  const closing = useLatest(onClose);
  // A file that leaves the list (deleted) takes the viewer with it; one not in it yet is waited for.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (file) shown.current = file.id;
    else if (shown.current === openId) {
      shown.current = null;
      closing.current();
    }
  }, [file, openId, closing]);

  const move = (to: number) => {
    const next = files[to];
    if (!next || to === at) return;
    setMenuOpen(false);
    setNotice(null);
    onMove(next.id);
  };
  const moving = useLatest((dir: 1 | -1) => move(at + dir));

  const downloading = useLatest(() => {
    if (!file) return;
    setNotice(null);
    client.download(file.id, file.share).catch(() => {
      const words = `The ${downloadWord(file).toLowerCase()} didn’t start. Check your connection, then try again.`;
      setNotice(words);
      setSaid(words);
    });
  });
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // What the view shown lends the viewer (frame.ts). Each is taken back as the view goes.
  const keys = useRef<KeyHandler | null>(null);
  const openFind = useRef<(() => void) | null>(null);
  const layers = useRef<{ close: () => void }[]>([]);
  // The same calls for as long as the viewer is open: a view reads its file again only for a reason of its own.
  const calls = useMemo(
    (): Omit<Frame, 'client' | 'layout' | 'tools' | 'lead' | 'rail' | 'sheets'> => ({
      cover: () => {
        setCovered(true);
        return () => setCovered(false);
      },
      report: (id, next, facts) => {
        if (isFailure(next)) warnFailed(id, next);
        setTold((was) => ({
          id,
          state: next,
          facts: facts ?? (was?.id === id ? was.facts : NO_FACTS),
        }));
      },
      onKeys: (handler) => {
        keys.current = handler;
        return () => {
          if (keys.current === handler) keys.current = null;
        };
      },
      onFind: (open) => {
        openFind.current = open;
        return () => {
          if (openFind.current === open) openFind.current = null;
        };
      },
      openLayer: (close) => {
        const layer = { close };
        layers.current.push(layer);
        return () => {
          layers.current = layers.current.filter((l) => l !== layer);
        };
      },
      say: setSaid,
      download: () => downloading.current(),
      move: (dir) => moving.current(dir),
      close: () => closing.current(),
    }),
    [downloading, moving, closing],
  );
  const frame = useMemo<Frame>(
    () => ({ ...calls, client, layout, tools, lead, rail, sheets }),
    [calls, client, layout, tools, lead, rail, sheets],
  );

  useViewerKeys(root, (e) => {
    const target = e.target instanceof Element ? e.target : null;
    // An open menu's keys are its own, and a focused player seeks with the arrows.
    if (target?.closest('[role="menu"]')) return false;
    if (target?.closest('[data-player]') && e.key !== ' ') return false;
    // A sheet over the stage keeps the keys from what it covers.
    if (target?.closest('[role="dialog"]') !== root.current && target?.closest('[role="dialog"]'))
      return false;
    if (keys.current?.(e)) return true;
    const go = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: files.length - 1 }[e.key];
    if (go === undefined) return false;
    move(go);
    return true;
  });

  // Control+F and ⌘F: the view's own Find, in place of the browser's, which could not see past the screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'f' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey)
        return;
      if (!openFind.current || !isTopViewer(root.current)) return;
      e.preventDefault();
      e.stopPropagation();
      openFind.current();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  const place = files.length > 1 ? `${at + 1} of ${files.length}` : null;

  // A finger's swipe over what does not scroll or zoom (a card, a player) moves, as over an image.
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const swipes = asCard || file?.file.group === 'video' || file?.file.group === 'audio';
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    const held = (e.target as Element).closest('input');
    touch.current =
      swipes && !held && t && e.touches.length === 1
        ? { x: t.clientX, y: t.clientY, t: e.timeStamp }
        : null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    if (!from || !t) return;
    const swipe = swipeOf(t.clientX - from.x, t.clientY - from.y, e.timeStamp - from.t);
    if (swipe === 'next') move(at + 1);
    else if (swipe === 'previous') move(at - 1);
  };

  if (!file) return null;
  const may = file.access === 'edit';
  const on = (act: ((f: ViewerFile) => void) | undefined) => (act ? () => act(file) : undefined);
  const share = may ? on(actions.onShare) : undefined;
  const rename = may ? on(actions.onRename) : undefined;
  const changeFolder = may ? on(actions.onMove) : undefined;
  const remove = may ? on(actions.onDelete) : undefined;
  const copyLink = on(actions.onCopyLink);
  const newTab = on(actions.onOpenInNewTab);
  const download = why === 'gone' ? undefined : () => downloading.current();
  const showDetails = () => setDetails(true);

  const entry = (label: string, icon: MenuEntry['icon'], run: (() => void) | undefined) =>
    run ? [{ label, icon, run }] : [];
  const entries: MenuEntry[] = [
    ...entry('Rename', PencilIcon, rename),
    ...entry('Change Folder', MoveIcon, changeFolder),
    ...entry('Copy Link', LinkIcon, copyLink),
    ...entry('Open in New Tab', NewTabIcon, newTab),
    ...entry('Details', InfoIcon, layout.wide ? undefined : showDetails),
    ...(remove ? [{ label: 'Delete File', icon: TrashIcon, run: remove, apart: true }] : []),
  ];

  const { group } = file.file;
  // The bar of a file that is read (a PDF, text) is its reading's; of anything else, and while it opens, the file's.
  const reading = (group === 'pdf' || group === 'text') && state === 'ready';
  const word = downloadWord(file);
  const phoneTools: MenuEntry[] = [
    ...entry('Share', ShareIcon, share),
    ...(asCard ? [] : entry(word, DownloadIcon, download)),
    ...(reading ? [] : entry('Details', InfoIcon, showDetails)),
    ...(asCard ? entry('Move', MoveIcon, changeFolder) : []),
    ...(reading ? [] : entry('Delete', TrashIcon, remove)),
  ];
  const sheet = layout.phone && details;
  const view = `${file.id} ${attempt}`;
  const near = [files[at - 1], files[at + 1]].filter((f) => f !== undefined);
  const strip = layout.phone && files.length > 1 && group === 'image' && !asCard;
  // A PDF's tools end in Find, which stands with Share and the download; any other's are set apart from them.
  const hasTools = !asCard && (group === 'image' || (group === 'text' && reading));

  return (
    <FrameContext value={frame}>
      <ViewerModal
        root={root}
        name={file.name}
        backCloses={backCloses && layout.touch}
        onEscape={() => {
          const top = layers.current[layers.current.length - 1];
          if (top) top.close();
          else onClose();
        }}
        onBack={onClose}
        className="bg-slate-950"
        data-file-viewer=""
      >
        <div className="flex h-full flex-col" inert={covered}>
          <TopBar
            file={file}
            place={place}
            layout={layout}
            toolsRef={setTools}
            hasTools={hasTools}
            onShare={share}
            onDownload={download}
            help={help}
            menuOpen={menuOpen}
            menuRef={setTrigger}
            onMenu={entries.length > 0 ? () => setMenuOpen((was) => !was) : undefined}
            onClose={onClose}
          />
          <div className="flex min-h-0 flex-1">
            <div ref={setRail} className="contents" />
            <main
              data-file-stage=""
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              className="relative min-w-0 flex-1 overflow-hidden"
            >
              {asCard ? (
                <FileCard
                  key={view}
                  file={file}
                  why={why}
                  onAgain={() => {
                    setTold(null);
                    setAttempt((n) => n + 1);
                  }}
                />
              ) : group === 'image' ? (
                <ImageView key={view} file={file} near={near} strip={strip} />
              ) : group === 'pdf' ? (
                <PdfView key={view} file={file} />
              ) : group === 'video' ? (
                <VideoView key={view} file={file} />
              ) : group === 'audio' ? (
                <AudioView key={view} file={file} />
              ) : (
                <TextView key={view} file={file} />
              )}
              {!layout.phone && at > 0 ? (
                <ViewerArrow dir="previous" label="Previous File" onClick={() => move(at - 1)} />
              ) : null}
              {!layout.phone && at < files.length - 1 ? (
                <ViewerArrow dir="next" label="Next File" onClick={() => move(at + 1)} />
              ) : null}
              {strip ? (
                <FileStrip
                  files={files}
                  at={at}
                  onOpen={(id) => move(files.findIndex((f) => f.id === id))}
                />
              ) : null}
              {notice ? (
                <p
                  data-file-notice=""
                  className="absolute inset-x-4 bottom-4 z-20 mx-auto my-0 w-fit max-w-md animate-fade-in rounded-2xl border border-white/15 bg-slate-800 px-4 py-2.5 text-center text-[13px] text-white shadow-lg motion-reduce:animate-none"
                >
                  {notice}
                </p>
              ) : null}
            </main>
            {layout.wide ? (
              <DetailsPanel file={file} opened={opened} />
            ) : details && !layout.phone ? (
              <DetailsPanel file={file} opened={opened} onClose={() => setDetails(false)} />
            ) : null}
          </div>
          {layout.phone ? (
            <div
              role="group"
              aria-label="File actions"
              className="flex h-[calc(72px+env(safe-area-inset-bottom,0px))] shrink-0 items-start justify-around border-t border-white/10 px-2 pt-1.5"
            >
              {reading ? <div ref={setLead} className="contents" /> : null}
              {phoneTools.map(({ label, icon, run }) => (
                <PhoneTool key={label} icon={icon} label={label} onClick={run} />
              ))}
            </div>
          ) : null}
          {menuOpen ? (
            <MoreMenu
              name={file.name}
              entries={entries}
              trigger={trigger}
              onClose={() => setMenuOpen(false)}
            />
          ) : null}
        </div>
        <div ref={setSheets} className="contents" />
        {sheet ? (
          <DetailsSheet file={file} opened={opened} onClose={() => setDetails(false)} />
        ) : null}
        <p aria-live="polite" className="sr-only">
          {place ? `${file.name}, ${place}` : file.name}
        </p>
        <p aria-live="polite" className="sr-only" data-file-said="">
          {said}
        </p>
      </ViewerModal>
    </FrameContext>
  );
}
