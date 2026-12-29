// The new tab's one box (extension.md "New tab"): typing searches the workspace, with rows to search the web or go to
// a typed address; Tab turns it into a question for AI, which opens in the side panel.
import { useEffect, useMemo, useRef, useState } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import { ASK_PENDING_KEY, type PendingAsk } from '../background/ask';
import type { ItemView } from '../shared/types';
import { WorkspaceIcon } from '../ui/AppIcon';
import { useDebounced, useEnterWhenFound, useLoad } from '../ui/hooks';
import { ArrowIcon, SearchIcon, SparklesIcon } from '../ui/icons';
import { ItemRow } from '../ui/ItemCard';
import { rpc } from '../ui/rpc';
import { addressOf } from './words';

export type Choice =
  | { kind: 'item'; item: ItemView }
  | { kind: 'go'; url: string }
  | { kind: 'web' }
  | { kind: 'ask' };

/** The rows under the box, in order: a typed address, the workspace's matches, the web, then Ask AI. */
export function choicesFor(text: string, items: ItemView[], asking: boolean): Choice[] {
  if (!text.trim()) return [];
  if (asking) return [{ kind: 'ask' }];
  const url = addressOf(text);
  return [
    ...(url ? [{ kind: 'go', url } as const] : []),
    ...items.map((item) => ({ kind: 'item', item }) as const),
    { kind: 'web' },
    { kind: 'ask' },
  ];
}

// This tab's window, read once the page opens: the side panel must be opened in the same moment as the key or click
// that asks for it (Chrome drops the request once anything is awaited, or when the background opens it on our behalf).
let windowId: number | undefined;
void globalThis.chrome?.windows?.getCurrent?.()?.then(
  (w) => (windowId = w.id),
  () => undefined,
);

/** Ask AI with the question: held for the side panel (which takes it as it opens, or at once when it is open), and
 *  the panel opened right away, in the person's own gesture. */
export function askInPanel(question: string) {
  const held: PendingAsk = { question, at: Date.now(), windowId };
  void chrome.storage.session.set({ [ASK_PENDING_KEY]: held });
  if (windowId === undefined || !chrome.sidePanel?.open) return void rpc.openAsk({ question });
  chrome.sidePanel.open({ windowId }).catch(() => void rpc.openAsk({ question }));
}

export function pick(choice: Choice, text: string) {
  const q = text.trim();
  if (choice.kind === 'item') location.assign(choice.item.url);
  else if (choice.kind === 'go') location.assign(choice.url);
  else if (choice.kind === 'web') void chrome.search.query({ text: q, disposition: 'CURRENT_TAB' });
  else askInPanel(q);
}

export function AskBox({ team }: { team: string | null }) {
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(false);
  const [selected, setSelected] = useState(0);
  const q = useDebounced(text, 150);
  const input = useRef<HTMLInputElement>(null);
  const results = useLoad<ItemView[]>(
    () => (q.trim() && !asking ? rpc.search({ q, team }).catch(() => []) : Promise.resolve([])),
    [q, team, asking],
  );
  const choices = useMemo(
    () => choicesFor(text, results.data ?? [], asking),
    [text, results.data, asking],
  );
  const enter = useEnterWhenFound({ words: text, settled: q, loading: results.loading }, () => {
    const first = choices.find((c) => c.kind === 'item');
    if (first) pick(first, text);
  });
  useEffect(() => input.current?.focus(), []);
  const toggle = () => {
    setAsking((a) => !a);
    setSelected(0);
    input.current?.focus();
  };
  const open = choices.length > 0;

  const onKey = (e: React.KeyboardEvent) => {
    if (isComposingKey(e)) return;
    enter.drop();
    if (e.key === 'Tab' && !e.shiftKey) {
      // Tab always switches, typed or not, as the chip says; Shift+Tab still leaves the box.
      e.preventDefault();
      toggle();
    } else if (e.key === 'ArrowDown' && open) {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, choices.length - 1));
    } else if (e.key === 'ArrowUp' && open) {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
    } else if (e.key === 'Enter' && choices[selected]) {
      e.preventDefault();
      // An item still shown from the words before waits for these words' own; an address, the web and AI take them now.
      if (choices[selected].kind === 'item' && enter.waiting) enter.ask(null);
      else pick(choices[selected], text);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSelected(0);
      if (asking) setAsking(false);
      else setText('');
    }
  };

  return (
    <div className="relative">
      <label className="flex h-14 items-center gap-3 rounded-[14px] bg-white px-[18px] shadow-[0_0_0_1px_#e2e8f0,0_8px_24px_-12px_rgba(15,23,42,0.2)] focus-within:shadow-[0_0_0_1.5px_#0f172a,0_8px_24px_-12px_rgba(15,23,42,0.2)] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155] dark:focus-within:shadow-[0_0_0_1.5px_#e2e8f0]">
        {asking ? <SparklesIcon size={22} /> : <WorkspaceIcon size={24} />}
        <input
          ref={input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSelected(0);
          }}
          onKeyDown={onKey}
          role="combobox"
          aria-expanded={open}
          aria-controls="newtab-choices"
          aria-activedescendant={open ? `newtab-choice-${selected}` : undefined}
          aria-label={asking ? 'Ask AI' : 'Search or ask'}
          placeholder={
            asking
              ? 'Ask AI about your workspace'
              : 'Search your workspace, ask a question, or type a web address'
          }
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={toggle}
          aria-pressed={asking}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${asking ? 'border-violet-300 bg-violet-50 text-violet-800 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950 dark:text-violet-200' : 'border-slate-300 text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'}`}
        >
          {asking ? <SearchIcon size={13} /> : <SparklesIcon size={13} />}
          {asking ? 'Search instead' : 'Ask AI'}
          <kbd className="rounded border border-current/30 px-1 font-sans text-[10px] opacity-70">
            Tab
          </kbd>
        </button>
      </label>
      {open && (
        <div
          id="newtab-choices"
          role="listbox"
          aria-label={asking ? 'Ask AI' : 'Results'}
          className="absolute inset-x-0 top-[62px] z-10 max-h-[60vh] overflow-y-auto rounded-[14px] bg-white p-1.5 shadow-[0_0_0_1px_#e2e8f0,0_24px_48px_-16px_rgba(15,23,42,0.35)] dark:bg-slate-900 dark:shadow-[0_0_0_1px_#334155,0_24px_48px_-16px_rgba(0,0,0,0.7)]"
        >
          {choices.map((choice, i) =>
            choice.kind === 'item' ? (
              <ItemRow
                key={choice.item.id}
                id={`newtab-choice-${i}`}
                item={choice.item}
                selected={i === selected}
                onPick={() => pick(choice, text)}
                onHover={() => setSelected(i)}
              />
            ) : (
              <div
                key={choice.kind}
                id={`newtab-choice-${i}`}
                role="option"
                aria-selected={i === selected}
                tabIndex={-1}
                onClick={() => pick(choice, text)}
                onMouseMove={() => setSelected(i)}
                className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm ${i === selected ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
              >
                <span className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {choice.kind === 'ask' ? (
                    <SparklesIcon />
                  ) : choice.kind === 'go' ? (
                    <ArrowIcon />
                  ) : (
                    <SearchIcon />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {choice.kind === 'go' ? (
                    <>
                      Go to <b className="font-semibold">{choice.url}</b>
                    </>
                  ) : choice.kind === 'web' ? (
                    <>
                      Search the web for <b className="font-semibold">“{text.trim()}”</b>
                    </>
                  ) : (
                    <>
                      Ask AI <b className="font-semibold">“{text.trim()}”</b>
                    </>
                  )}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {choice.kind === 'ask'
                    ? 'Side panel'
                    : choice.kind === 'web'
                      ? 'Default search'
                      : ''}
                </span>
              </div>
            ),
          )}
          {!asking && results.loading && q.trim() && (
            <p className="px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400">Searching…</p>
          )}
        </div>
      )}
    </div>
  );
}
