'use client';

// The AI control on the Selected Text bar of a slide's or an infographic page's label (docs/specs/007-editor/
// ai-text-actions.md "Where it shows"): the AI button, and under it (or over it, when the bar sits over the words, so
// the card never covers the suggestion it is about) the menu, then the card. It hangs inside the bar's own wrapper,
// not in a portal, so focus moving into its prompt field or its buttons is the bar's and never ends the editing.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LabelSuggestion } from '@liveworkspace/workbench/components/label-editor/useLabelSuggestion';
import { HoverCard } from '@livedocuments/ui';
import { noFocusSteal } from '@liveworkspace/document-editor/components/rich-text/ToolbarDropdown';
import { TOOLBAR_CONTROL_REST } from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import { track } from '@/lib/telemetry';
import { AiTextButtonFace } from './AiTextButtonFace';
import { AiTextPanel } from './AiTextPanel';
import { labelAiSurface } from './label-ai-surface';
import { AI_TEXT_WORDS } from './ai-text-words';

const PRESSED = 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100';
// The screen px the editor's top bar takes: a panel over the Selected Text bar must clear it, or it goes under.
const ROOM_TOP = 72;

export function AiTextLabelControl({ suggest }: { suggest: LabelSuggestion }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const surface = useMemo(() => labelAiSurface(suggest), [suggest]);
  // Over the bar when the bar is over the words and the panel fits above it (under the editor's top bar), under it
  // otherwise; weighed again as the panel changes size (the menu, then the shorter card).
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const words = suggest.editor()?.getBoundingClientRect();
      const bar = button.current?.getBoundingClientRect();
      const height = panel.current?.offsetHeight ?? 0;
      if (words && bar) setUp(bar.top < words.top && bar.top - height - 8 >= ROOM_TOP);
    };
    place();
    const el = panel.current;
    const observer = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (el) observer?.observe(el);
    return () => observer?.disconnect();
  }, [open, suggest]);
  return (
    <div className="relative">
      <HoverCard title={AI_TEXT_WORDS.button} description={AI_TEXT_WORDS.buttonHint}>
        <button
          ref={button}
          type="button"
          aria-label={AI_TEXT_WORDS.button}
          aria-haspopup="menu"
          aria-expanded={open}
          onMouseDown={noFocusSteal}
          onClick={() => {
            if (!open) track('UI', 'Opened', 'AiTextMenu');
            setOpen((o) => !o);
          }}
          className={`flex h-8 items-center justify-center rounded-md px-2 transition ${
            open ? PRESSED : TOOLBAR_CONTROL_REST
          }`}
        >
          <AiTextButtonFace />
        </button>
      </HoverCard>
      {open ? (
        <div
          ref={panel}
          data-ai-text-panel=""
          // Its whole box shows past a page's edge with the bar's (useLabelToolbarPlacement), the prompt field too.
          data-toolbar-popup=""
          className={`absolute right-0 z-10 animate-fade-in rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40 ${
            up ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          <AiTextPanel surface={surface} onClose={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}
