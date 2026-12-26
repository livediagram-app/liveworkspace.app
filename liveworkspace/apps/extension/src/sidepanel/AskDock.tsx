// Ask, at the panel's foot (extension.md "Side panel" "Ask"): a question about the page and the workspace, the page (or
// the person's selection) as a removable chip, the answer streaming in, and its sources as chips (an item opens it; This
// Page is only named). With answers it grows, and Expand gives it the whole panel.
import { useEffect, useRef } from 'react';
import {
  lucideArrowUp,
  lucideGlobe,
  lucideMaximize2,
  lucideMinimize2,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { cutText } from '@liveworkspace/model-core/text-cut';
import type { AskContext, AskSourceChip } from '../shared/ask';
import { AppIcon } from '../ui/AppIcon';
import { IconButton } from '../ui/Button';
import { TipButton } from '../ui/TipButton';
import { CloseIcon, PlusIcon, SparklesIcon } from '../ui/icons';
import { rpc } from '../ui/rpc';
import type { Turn } from './useAsk';

const SendUpIcon = lucideGlyph(lucideArrowUp, 14);
const PageIcon = lucideGlyph(lucideGlobe, 12);
const ExpandIcon = lucideGlyph(lucideMaximize2, 14);
const CollapseIcon = lucideGlyph(lucideMinimize2, 14);

type Props = {
  turns: Turn[];
  busy: boolean;
  context: AskContext | null;
  expanded: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onAsk: (question: string) => void;
  onAddPage: () => void;
  onRemoveContext: () => void;
  onExpand: (on: boolean) => void;
  onClear: () => void;
};

const CHIP_TONES: Record<string, string> = {
  liveplanner: 'bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  livediagram: 'bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  liveknowledge: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  livedesign: 'bg-pink-50 text-pink-800 dark:bg-pink-950 dark:text-pink-200',
  livedocuments: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
};
const PAGE_TONE = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';

function SourceChip({ source }: { source: AskSourceChip }) {
  const tone = (source.app && CHIP_TONES[source.app]) || PAGE_TONE;
  const body = (
    <>
      {source.app ? <AppIcon app={source.app} size={14} /> : <PageIcon />}
      <span className="max-w-40 truncate">{source.title}</span>
    </>
  );
  const cls = `inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-semibold ${tone}`;
  if (!source.itemId || !source.url) return <span className={cls}>{body}</span>;
  const url = source.url;
  return (
    <button
      type="button"
      aria-label={`Open ${source.title}`}
      onClick={() => void rpc.open({ url })}
      className={`${cls} hover:underline`}
    >
      {body}
    </button>
  );
}

export function AskDock({
  turns,
  busy,
  context,
  expanded,
  draft,
  onDraft,
  onAsk,
  onAddPage,
  onRemoveContext,
  onExpand,
  onClear,
}: Props) {
  const input = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);

  // The newest answer stays in view as it grows.
  useEffect(() => {
    const el = thread.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns.length, last?.answer, last?.state]);

  useEffect(() => {
    if (expanded) input.current?.focus();
  }, [expanded]);

  const submit = () => {
    if (!draft.trim() || busy) return;
    onAsk(draft);
    onDraft('');
  };

  return (
    <section
      aria-label="Ask AI"
      className={`flex flex-col border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60 ${expanded ? 'min-h-0 flex-1' : 'shrink-0'}`}
    >
      {turns.length > 0 && (
        <div className="flex items-center gap-2 px-3.5 pt-2">
          <SparklesIcon size={14} />
          <span className="flex-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Ask AI
          </span>
          <button
            type="button"
            onClick={onClear}
            className="rounded-md px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            New Chat
          </button>
          <IconButton
            label={expanded ? 'Show the Item' : 'Expand Ask'}
            onClick={() => onExpand(!expanded)}
            className="size-7"
          >
            {expanded ? <CollapseIcon /> : <ExpandIcon />}
          </IconButton>
        </div>
      )}
      {turns.length > 0 && (
        <div
          ref={thread}
          aria-live="polite"
          className={`overflow-y-auto px-3.5 pt-2 ${expanded ? 'min-h-0 flex-1' : 'max-h-[38vh]'}`}
        >
          {turns.map((turn, i) => (
            <div key={i} className="mb-3">
              <p className="mb-1.5 ml-8 rounded-[10px] bg-slate-200/70 px-3 py-2 text-[13px] text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                {turn.question}
              </p>
              <div className="rounded-[10px] border border-slate-200 bg-white px-3 py-2.5 text-[13px] leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                {turn.answer ? (
                  <p className="whitespace-pre-wrap">{turn.answer}</p>
                ) : turn.state === 'streaming' ? (
                  <p className="animate-shimmer text-slate-500 dark:text-slate-400">
                    Reading the page and your workspace…
                  </p>
                ) : null}
                {turn.state === 'error' && (
                  <p className="mt-1 text-[12px] font-medium text-red-700 dark:text-red-300">
                    {turn.error}
                  </p>
                )}
                {turn.sources.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Sources">
                    {turn.sources.map((s, n) => (
                      <SourceChip key={`${s.itemId ?? 'page'}-${n}`} source={s} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="px-3.5 pt-2 pb-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {context ? (
            <span
              className={`inline-flex h-6 max-w-full items-center gap-1 rounded-full pr-0.5 pl-2 text-[11px] font-semibold ${PAGE_TONE}`}
            >
              <PageIcon />
              <span className="truncate">
                {context.selection
                  ? `Selection: ${cutText(context.text, 40)}`
                  : context.title || 'This Page'}
              </span>
              <TipButton
                label="Remove the Page"
                onClick={onRemoveContext}
                className="size-5! rounded-full! hover:bg-slate-300/70! dark:hover:bg-slate-700!"
              >
                <CloseIcon size={10} />
              </TipButton>
            </span>
          ) : (
            <button
              type="button"
              onClick={onAddPage}
              className="inline-flex h-6 items-center gap-1 rounded-full border border-dashed border-slate-300 px-2 text-[11px] font-semibold text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:border-slate-600 dark:text-slate-300 dark:hover:text-white"
            >
              <PlusIcon size={12} />
              Add This Page
            </button>
          )}
        </div>
        <label className="flex min-h-[42px] items-end gap-2 rounded-[10px] border border-slate-300 bg-white py-1.5 pr-1.5 pl-3 focus-within:border-slate-900 dark:border-slate-600 dark:bg-slate-950 dark:focus-within:border-slate-300">
          <textarea
            ref={input}
            rows={1}
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter that finishes an input method's word (Japanese, Chinese, Korean) is the word's, not Send.
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            aria-label="Ask AI"
            placeholder="Ask about this page and your workspace"
            className="max-h-28 min-h-[28px] min-w-0 flex-1 resize-none bg-transparent py-1 text-[13px] text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
          <TipButton
            label="Send"
            disabled={!draft.trim() || busy}
            onClick={submit}
            className="size-[30px]! bg-slate-900! text-white! hover:bg-slate-800! disabled:opacity-40 dark:bg-slate-100! dark:text-slate-900!"
          >
            <SendUpIcon />
          </TipButton>
        </label>
      </div>
    </section>
  );
}
