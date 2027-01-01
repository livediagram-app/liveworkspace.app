'use client';

// The page shown, out of how many, with a page to type (liveworkspace/docs/specs/006-media/file-viewer.md "How each file
// opens").
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import { useState } from 'react';
import { FOCUS, Tool } from '../chrome/controls';
import { DownIcon, UpIcon } from '../chrome/glyphs';

export function PageNumber({
  current,
  pages,
  onStep,
  onGo,
}: {
  current: number;
  pages: number;
  onStep: (dir: 1 | -1) => void;
  onGo: (n: number) => void;
}) {
  // What is being typed, until it is gone to.
  const [typed, setTyped] = useState<string | null>(null);
  const go = () => {
    const n = Number.parseInt(typed ?? '', 10);
    setTyped(null);
    if (Number.isFinite(n)) onGo(Math.min(pages, Math.max(1, n)));
  };
  const digits = String(pages).length;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium tabular-nums text-white/85">
      <Tool
        icon={UpIcon}
        label="Previous Page"
        disabled={current <= 1}
        onClick={() => onStep(-1)}
      />
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={`Page, of ${pages}`}
        value={typed ?? String(current)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setTyped(e.target.value)}
        onBlur={() => {
          if (typed !== null) go();
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || isComposingKey(e)) return;
          e.preventDefault();
          go();
          e.currentTarget.select();
        }}
        className={`h-8 rounded-lg border border-white/20 bg-white/10 text-center text-[12.5px] font-semibold text-white pointer-coarse:h-11 pointer-coarse:text-[16px] ${FOCUS}`}
        style={{ width: `${Math.max(40, 20 + digits * 9)}px` }}
      />
      <span className="whitespace-nowrap">of {pages}</span>
      <Tool
        icon={DownIcon}
        label="Next Page"
        disabled={current >= pages}
        onClick={() => onStep(1)}
      />
    </span>
  );
}
