'use client';

// Text and code on the stage (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "Safety"): the first
// 1 MB, each line numbered, code coloured, in blocks of rows of which only those near the screen are in the page. Every
// character is written as a text node: an HTML file is its source here, never a page.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCopiedFlash } from '@liveworkspace/ui';
import { FindBar } from '../chrome/FindBar';
import { Opening } from '../chrome/Opening';
import { FOCUS, PhoneTool, Tool } from '../chrome/controls';
import { CheckIcon, CopyIcon, SearchIcon, WrapIcon } from '../chrome/glyphs';
import { failureOf } from '../failure';
import { findAll, foldParts, foldQuery, marksOf } from '../find';
import { useFrame, useFrameFind, useFrameKeys } from '../frame';
import type { ViewerFile } from '../types';
import {
  BLOCK_ROWS,
  blockAt,
  blockTops,
  blocksIn,
  guessBlock,
  piecesOf,
  rowOf,
  rowsOf,
  type Rows,
  type Stretch,
} from './rows';
import { languageOf, scanCode } from './scan';

/** The text read. */
export const TEXT_BYTES = 1024 * 1024;
const ARROW_PX = 60;
const TYPING_MS = 160;

// By scan.ts's colours: comment, string, number, word, key.
const COLOURS = [
  '',
  'text-slate-300/80',
  'text-emerald-300',
  'text-amber-300',
  'text-violet-300',
  'text-sky-300',
];
const NO_COLOURS = new Uint32Array();
const NO_MARKS: readonly Stretch[] = [];

const clean = (text: string) => text.replaceAll('\r\n', '\n').replaceAll('\r', '\n');

export function TextView({ file }: { file: ViewerFile }) {
  const { client, report } = useFrame();
  const { id, share } = file;
  const [read, setRead] = useState<{ text: string; cut: boolean } | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    const ask = () => client.text(id, TEXT_BYTES, { share, signal: stop.signal });
    ask()
      // An address kept from earlier may have run out: once more, at a fresh one.
      .catch(async (error: unknown) => {
        if (stop.signal.aborted || failureOf(error) !== 'gone') throw error;
        await client.address(id, share, true);
        return ask();
      })
      .then(
        ({ text, cut }) => {
          if (!stop.signal.aborted) setRead({ text: clean(text), cut });
        },
        (error: unknown) => {
          if (!stop.signal.aborted) report(id, failureOf(error));
        },
      );
    return () => stop.abort();
  }, [client, report, id, share]);
  return read ? (
    <TextPage file={file} text={read.text} cut={read.cut} />
  ) : (
    <Opening name={file.name} />
  );
}

const Block = memo(function Block({
  text,
  rows,
  block,
  colours,
  marks,
  now,
  wrap,
  gutter,
  onHeight,
}: {
  text: string;
  rows: Rows;
  block: number;
  colours: Uint32Array;
  marks: readonly Stretch[];
  /** The current match's number, when it is in this block. */
  now: number;
  wrap: boolean;
  gutter: string;
  onHeight: (block: number, height: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    const tell = () => {
      if (box.offsetHeight > 0) onHeight(block, box.offsetHeight);
    };
    tell();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(tell);
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [block, onHeight, wrap]);
  const lines: ReactNode[] = [];
  const to = Math.min(rows.start.length, (block + 1) * BLOCK_ROWS);
  for (let r = block * BLOCK_ROWS; r < to; r++) {
    const pieces = piecesOf(text, rows.start[r]!, rows.end[r]!, colours, marks);
    lines.push(
      <div key={r} className="flex">
        <span
          aria-hidden
          className="shrink-0 select-none pr-3 text-right text-white/60 sm:pr-5"
          style={{ width: gutter }}
        >
          {rows.line[r] || ''}
        </span>
        <span
          className={`min-w-0 flex-1 pr-4 text-slate-100 ${wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'whitespace-pre'}`}
        >
          {pieces.length === 0 ? '​' : null}
          {pieces.map((piece, i) =>
            piece.match >= 0 ? (
              <mark
                key={i}
                data-now={piece.match === now ? '' : undefined}
                className={`rounded-[2px] text-slate-950 ${piece.match === now ? 'bg-amber-500 ring-[1.5px] ring-amber-500' : 'bg-amber-200'}`}
              >
                {piece.text}
              </mark>
            ) : piece.colour ? (
              <span key={i} className={COLOURS[piece.colour]}>
                {piece.text}
              </span>
            ) : (
              piece.text
            ),
          )}
        </span>
      </div>,
    );
  }
  return <div ref={el}>{lines}</div>;
});

function TextPage({ file, text, cut }: { file: ViewerFile; text: string; cut: boolean }) {
  const { layout, tools, lead, report, say, download } = useFrame();
  const scroller = useRef<HTMLDivElement>(null);
  const [wrap, setWrap] = useState(true);
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState('');
  const { copied, flash } = useCopiedFlash();

  const rows = useMemo(() => rowsOf(text), [text]);
  const colours = useMemo(() => {
    const language = languageOf(file.name);
    return language ? scanCode(text, language) : NO_COLOURS;
  }, [text, file.name]);

  const lines = `${rows.lines.toLocaleString('en')}${cut ? '+' : ''} ${rows.lines === 1 ? 'line' : 'lines'}`;
  useEffect(() => {
    report(file.id, 'ready', { lines });
  }, [report, file.id, lines]);

  // Where the scroller is, and each block's height once drawn.
  const [at, setAt] = useState({ top: 0, height: 800, width: 800 });
  const [heights, setHeights] = useState<{ wrap: boolean; of: ReadonlyMap<number, number> }>({
    wrap,
    of: new Map(),
  });
  const lineHeight = layout.phone ? 22 : 26;
  const charWidth = layout.phone ? 7.6 : 8.5;
  const digits = String(rows.lines).length;
  const gutter = `calc(${Math.max(layout.phone ? 2 : 3, digits)}ch + ${layout.phone ? '1.6rem' : '2rem'})`;
  const cols = wrap
    ? Math.max(20, Math.floor((at.width - (digits + 6) * charWidth) / charWidth))
    : Infinity;
  const count = blocksIn(rows);
  const guesses = useMemo(
    () => Float64Array.from({ length: count }, (_, b) => guessBlock(rows, b, cols, lineHeight)),
    [rows, count, cols, lineHeight],
  );
  const known = heights.wrap === wrap ? heights.of : null;
  const tops = useMemo(
    () => blockTops(count, (b) => known?.get(b) ?? guesses[b]!),
    [count, known, guesses],
  );
  const [onHeight] = useState(() => (block: number, height: number) => {
    setHeights((was) =>
      was.of.get(block) === height ? was : { ...was, of: new Map(was.of).set(block, height) },
    );
  });

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const read = () =>
      setAt((was) =>
        was.top === el.scrollTop && was.height === el.clientHeight && was.width === el.clientWidth
          ? was
          : {
              top: el.scrollTop,
              height: el.clientHeight || 800,
              width: el.clientWidth || 800,
            },
      );
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    el.addEventListener('scroll', onScroll, { passive: true });
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(read) : null;
    sizes?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', onScroll);
      sizes?.disconnect();
    };
  }, []);

  // The row at the top of the screen stays there when a block above it turns out taller or shorter than guessed.
  const before = useRef(tops);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = tops;
    const el = scroller.current;
    if (!el || was === tops || el.scrollTop === 0) return;
    const block = blockAt(was, el.scrollTop);
    const moved = (tops[block] ?? 0) - (was[block] ?? 0);
    if (moved !== 0) el.scrollTop += moved;
  }, [tops]);

  const first = blockAt(tops, at.top - at.height);
  const last = blockAt(tops, at.top + at.height * 2);

  // Find.
  const [sought, setSought] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSought(finding ? foldQuery(query) : ''), TYPING_MS);
    return () => clearTimeout(timer);
  }, [finding, query]);
  const folded = useMemo(() => (finding ? foldParts([text]) : null), [finding, text]);
  const matches = useMemo(
    () => (folded && sought ? findAll(folded, sought) : []),
    [folded, sought],
  );
  const marks = useMemo(
    () => (folded && matches.length ? marksOf(folded, matches) : NO_MARKS),
    [folded, matches],
  );
  const [chosen, setChosen] = useState<{ query: string; at: number } | null>(null);
  // The first match at or after the top of the screen, as it was when the search began.
  const [from, setFrom] = useState(0);
  const begin = marks.findIndex((mark) => mark.from >= from);
  const now =
    matches.length === 0
      ? -1
      : chosen?.query === sought
        ? chosen.at
        : begin < 0
          ? 0
          : marks[begin]!.match;
  const nowAt = now < 0 || !folded ? null : folded.at[matches[now]!.start]!;
  const nowBlock = nowAt === null ? -1 : Math.floor(rowOf(rows, nowAt) / BLOCK_ROWS);
  const wanted = nowAt === null ? null : `${sought} ${now}`;

  // The current match is brought into view once: its block first, then the mark itself once it is drawn.
  const went = useRef<string | null>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || wanted === null || went.current === wanted) return;
    const mark = el.querySelector('mark[data-now]');
    if (!mark) {
      el.scrollTop = Math.max(0, tops[nowBlock]! - el.clientHeight / 3);
      setAt((was) => ({ ...was, top: el.scrollTop }));
      return;
    }
    went.current = wanted;
    const box = mark.getBoundingClientRect();
    const stage = el.getBoundingClientRect();
    if (box.top < stage.top + 72 || box.bottom > stage.bottom - 48)
      el.scrollTop += box.top - stage.top - stage.height / 3;
    if (box.right > stage.right - 24 || box.left < stage.left + 48)
      el.scrollLeft += box.left - stage.left - stage.width / 3;
  }, [wanted, nowBlock, tops, first, last]);

  const openFind = () => {
    setFrom(rows.start[Math.min(rows.start.length - 1, blockAt(tops, at.top) * BLOCK_ROWS)] ?? 0);
    setFinding(true);
  };
  const closeFind = () => {
    setFinding(false);
    went.current = null;
    scroller.current?.focus({ preventScroll: true });
  };
  const step = (dir: 1 | -1) => {
    const n = matches.length;
    if (n > 0) setChosen({ query: sought, at: (now + dir + n) % n });
  };
  useFrameFind(openFind);

  const copyAll = () => {
    const done = () => {
      flash();
      say(cut ? 'Copied the first 1 MB' : 'Copied');
    };
    void Promise.resolve(
      navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('no clipboard')),
    )
      .then(done)
      .catch(() => say('The text couldn’t be copied'));
  };

  useFrameKeys((e) => {
    const screen = Math.max(ARROW_PX, at.height - ARROW_PX);
    const by: Record<string, number> = {
      ArrowDown: ARROW_PX,
      ArrowUp: -ARROW_PX,
      PageDown: screen,
      PageUp: -screen,
      Home: -Infinity,
      End: Infinity,
    };
    const px = by[e.key];
    const el = scroller.current;
    if (px === undefined || !el) return false;
    el.scrollTop = Number.isFinite(px) ? el.scrollTop + px : px > 0 ? el.scrollHeight : 0;
    return true;
  });

  const blocks: number[] = [];
  for (let b = first; b <= last && b < count; b++) blocks.push(b);
  return (
    <>
      {tools && !layout.phone
        ? createPortal(
            <>
              <Tool
                icon={SearchIcon}
                label="Find"
                pressed={finding}
                onClick={finding ? closeFind : openFind}
              />
              <Tool
                icon={WrapIcon}
                label="Wrap Lines"
                pressed={wrap}
                onClick={() => setWrap(!wrap)}
              />
              <Tool
                icon={copied ? CheckIcon : CopyIcon}
                label={copied ? 'Copied' : 'Copy All'}
                onClick={copyAll}
              />
            </>,
            tools,
          )
        : null}
      {lead
        ? createPortal(
            <>
              <PhoneTool icon={SearchIcon} label="Find" expanded={finding} onClick={openFind} />
              <PhoneTool
                icon={copied ? CheckIcon : CopyIcon}
                label={copied ? 'Copied' : 'Copy All'}
                onClick={copyAll}
              />
            </>,
            lead,
          )
        : null}
      <div className="absolute inset-0 flex justify-center sm:px-[72px] sm:py-6 lg:px-[88px]">
        <div
          ref={scroller}
          data-file-text=""
          tabIndex={0}
          role="region"
          aria-label={`Text of ${file.name}`}
          className="size-full max-w-[1080px] overflow-auto overscroll-contain border-white/10 bg-slate-900 py-4 font-mono text-[12.5px] leading-[22px] outline-none [overflow-anchor:none] [scrollbar-color:rgb(255_255_255/0.3)_transparent] [tab-size:4] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/40 sm:rounded-xl sm:border sm:text-[14px] sm:leading-[26px]"
        >
          <div
            style={{
              paddingTop: tops[first],
              paddingBottom: tops[count]! - tops[Math.min(count, last + 1)]!,
              minWidth: wrap ? undefined : `calc(${rows.longest}ch + 6rem)`,
            }}
          >
            {blocks.map((b) => (
              <Block
                key={b}
                text={text}
                rows={rows}
                block={b}
                colours={colours}
                marks={marks}
                now={b === nowBlock ? now : -1}
                wrap={wrap}
                gutter={gutter}
                onHeight={onHeight}
              />
            ))}
          </div>
          {cut ? (
            <div className="sticky left-0 mx-4 mt-4 flex max-w-full flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 font-sans text-[13px] leading-5 text-white/75 sm:mx-6">
              <span className="min-w-0 flex-1">
                Only the first 1 MB is shown. Download the file for the rest.
              </span>
              <button
                type="button"
                onClick={download}
                className={`h-9 cursor-pointer rounded-full bg-white/10 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/20 motion-reduce:transition-none pointer-coarse:h-11 ${FOCUS}`}
              >
                <span className="text-optical-line">Download</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {finding ? (
        <FindBar
          label="Find in This File"
          query={query}
          onQuery={setQuery}
          total={matches.length}
          at={now}
          searching={foldQuery(query) !== sought}
          onStep={step}
          onClose={closeFind}
          place="right-[88px] lg:right-[104px]"
        />
      ) : null}
    </>
  );
}
