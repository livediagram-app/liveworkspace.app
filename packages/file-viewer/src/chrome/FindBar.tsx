'use client';

// Find, for a PDF and for text (liveworkspace/docs/specs/006-media/file-viewer.md "Find"): over the stage's top right, and
// across the top of a phone's, where its keyboard never covers it.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { isComposingKey } from '@liveworkspace/ui';
import { countWords } from '../find';
import { useFrame, useLayer } from '../frame';
import { CloseIcon, DownIcon, SearchIcon, UpIcon, type Icon } from './glyphs';
import { FOCUS } from './controls';

function BarButton({
  icon: Glyph,
  label,
  disabled,
  onClick,
}: {
  icon: Icon;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10 disabled:cursor-default disabled:opacity-35 motion-reduce:transition-none pointer-coarse:size-11 ${FOCUS}`}
    >
      <Glyph size={16} aria-hidden />
    </button>
  );
}

export function FindBar({
  label,
  query,
  onQuery,
  total,
  at,
  searching,
  onStep,
  onClose,
  place = 'right-5 lg:right-[76px]',
}: {
  /** "Find in This PDF". */
  label: string;
  query: string;
  onQuery: (query: string) => void;
  total: number;
  at: number;
  searching: boolean;
  onStep: (dir: 1 | -1) => void;
  onClose: () => void;
  /** Its right edge, from the tablet up. */
  place?: string;
}) {
  const { layout, say } = useFrame();
  const field = useRef<HTMLInputElement>(null);
  useLayer(true, onClose);
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
    field.current?.select();
  }, []);
  const count = query.trim() ? countWords(total, at, searching) : '';
  const settled = !searching && count;
  useEffect(() => {
    if (settled) say(settled);
  }, [settled, say]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || isComposingKey(e.nativeEvent)) return;
    e.preventDefault();
    onStep(e.shiftKey ? -1 : 1);
  };
  return (
    <div
      role="search"
      aria-label={label}
      className={`absolute z-20 flex h-11 animate-fade-in items-center gap-1 rounded-full border border-white/15 bg-slate-800 pl-3.5 pr-1.5 text-white shadow-lg motion-reduce:animate-none pointer-coarse:h-12 pointer-coarse:pr-0.5 ${
        layout.phone ? 'inset-x-3 top-3' : `top-3.5 w-80 pointer-coarse:w-96 ${place}`
      }`}
    >
      <SearchIcon size={15} aria-hidden className="shrink-0 opacity-60" />
      <input
        ref={field}
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={onKeyDown}
        // 16 px on a phone, which zooms the page into a smaller field.
        className="ml-1.5 h-full min-w-0 flex-1 bg-transparent text-[13.5px] outline-none pointer-coarse:text-[16px]"
      />
      <span className="shrink-0 px-1 text-xs tabular-nums text-white/75 text-optical-line">
        {count}
      </span>
      <BarButton
        icon={UpIcon}
        label="Previous Match"
        disabled={total === 0}
        onClick={() => onStep(-1)}
      />
      <BarButton
        icon={DownIcon}
        label="Next Match"
        disabled={total === 0}
        onClick={() => onStep(1)}
      />
      <BarButton icon={CloseIcon} label="Close Find" onClick={onClose} />
    </div>
  );
}
