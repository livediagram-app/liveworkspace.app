'use client';

// AI on selected text's menu (docs/specs/007-editor/ai-text-actions.md "The menu"; blueprint "Presentation and UX"):
// the free prompt at its top, Rewrite, Shorten, Expand, Fix Spelling and Grammar, Change Tone and Translate (each of
// those two opening its list in place, with Back), and the source line under a hairline. A guest sees the sign-in
// line instead. Its rows never take focus from the words but the prompt field does, as the link field does. Its keys
// are a menu's (menus.md "Keyboard"), the prompt field the stop above the first row.
import {
  isComposingKey,
  menuItemsOf,
  menuKeyIntent,
  moveIndex,
  typeaheadActive,
  typeaheadIndex,
  typeaheadQuery,
  type TypeaheadState,
} from '@liveworkspace/ui';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  lucideArrowUp,
  lucideCheck,
  lucideChevronLeft,
  lucideChevronRight,
  lucideGlobe,
  lucideMaximize2,
  lucideMegaphone,
  lucideMinimize2,
  lucidePencilLine,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livedocuments/ui';
import { ASK_BUILT_IN_PER_PERSON_PER_DAY } from '@liveworkspace/ask';
import { AI_CREDIT_COSTS, usesAiCredits } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { WorkbenchAiSource } from '@liveworkspace/workbench/components/ai/WorkbenchAiSource';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { TEXT_ACTION_PROMPT_MAX, type TextActionKind } from '@livedocuments/api-schema';
import {
  AI_TEXT_ROWS,
  AI_TEXT_TONES,
  AI_TEXT_WORDS,
  languagesFor,
  type AiTextChoice,
} from './ai-text-words';

const G = (glyph: Parameters<typeof lucideGlyph>[0]) => lucideGlyph(glyph, 16);
const RewriteIcon = G(lucidePencilLine);
const ShortenIcon = G(lucideMinimize2);
const ExpandIcon = G(lucideMaximize2);
const FixIcon = G(lucideCheck);
const ToneIcon = G(lucideMegaphone);
const TranslateIcon = G(lucideGlobe);
const ROW_ICON: Partial<Record<TextActionKind, ReactNode>> = {
  rewrite: <RewriteIcon />,
  shorten: <ShortenIcon />,
  expand: <ExpandIcon />,
  fix: <FixIcon />,
};
const NextIcon = lucideGlyph(lucideChevronRight, 14);
const BackIcon = lucideGlyph(lucideChevronLeft, 14);
const SendIcon = lucideGlyph(lucideArrowUp, 14);

const ROW =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-default disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800';
const ICON = 'flex h-4 w-4 shrink-0 items-center justify-center text-slate-500 dark:text-slate-400';

function Row({
  icon,
  label,
  hint,
  more = false,
  opens,
  disabled,
  onPick,
}: {
  icon?: ReactNode;
  label: string;
  hint?: string;
  more?: boolean;
  // The list it opens, which Back gives the focus back from.
  opens?: Pane;
  disabled?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      aria-haspopup={more ? 'menu' : undefined}
      data-opens={opens}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
      className={ROW}
    >
      {icon ? <span className={ICON}>{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint ? (
        <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">{hint}</span>
      ) : null}
      {more ? (
        <span className={ICON}>
          <NextIcon />
        </span>
      ) : null}
    </button>
  );
}

type Pane = 'main' | 'tone' | 'translate';

export function AiTextMenu({
  signedIn,
  blocked,
  onChoose,
}: {
  signedIn: boolean;
  // Why the words cannot be changed (too long, not text): said at the top, the rows off.
  blocked?: string | null;
  onChoose: (choice: AiTextChoice) => void;
}) {
  const [pane, setPane] = useState<Pane>('main');
  const [prompt, setPrompt] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const typed = useRef<TypeaheadState>({ query: '', at: 0 });
  const { signInHref } = useAuthHrefs();
  useEffect(() => {
    if (signedIn && !blocked) field.current?.focus({ preventScroll: true });
  }, [signedIn, blocked]);
  // A list opening in place takes away the row that opened it, and Back takes away the list: the focus goes to the
  // list's first choice, and back to its row, never to the page behind.
  const shown = useRef<Pane>('main');
  useLayoutEffect(() => {
    const was = shown.current;
    if (was === pane) return;
    shown.current = pane;
    const items = rows.current ? menuItemsOf(rows.current) : [];
    const to = pane === 'main' ? items.find((el) => el.dataset.opens === was) : items[1];
    to?.focus({ preventScroll: true });
  }, [pane]);
  const onKeys = (e: KeyboardEvent<HTMLElement>) => {
    const items = rows.current ? menuItemsOf(rows.current) : [];
    const inField = e.target === field.current;
    if (items.length === 0 || isComposingKey(e)) return;
    if (inField && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const current = items.indexOf(document.activeElement as HTMLElement);
    if (current < 0 && !inField) return;
    const now = Date.now();
    const intent = menuKeyIntent(e, {
      inSubmenu: pane !== 'main',
      onSubmenuTrigger: !!items[current]?.dataset.opens,
      searching: typeaheadActive(typed.current, now),
    });
    let to: HTMLElement | undefined;
    if (intent?.kind === 'move') {
      const stops =
        field.current && (intent.to === 'next' || intent.to === 'previous')
          ? [field.current, ...items]
          : items;
      to = stops[moveIndex(stops.indexOf(e.target as HTMLElement), stops.length, intent.to)];
    } else if (intent?.kind === 'type') {
      typed.current = typeaheadQuery(typed.current, intent.char, now);
      const names = items.map((el) => el.textContent ?? '');
      to = items[typeaheadIndex(names, current, typed.current.query)];
    } else if (intent?.kind === 'enter-submenu') items[current]?.click();
    else if (intent?.kind === 'leave-submenu') setPane('main');
    // Enter, Space, Escape and Tab are the button's and the frame's own.
    else return;
    e.preventDefault();
    e.stopPropagation();
    to?.focus();
  };

  if (!signedIn)
    return (
      <div data-ai-text-menu="" className="flex flex-col gap-2 p-2">
        <p className="text-[13px] leading-5 text-slate-700 dark:text-slate-200">
          {AI_TEXT_WORDS.signIn}
        </p>
        <a
          href={signInHref}
          className="inline-flex h-8 items-center justify-center self-start rounded-md bg-brand-700 px-3 text-xs font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:bg-brand-600 dark:hover:bg-brand-500"
        >
          Sign In
        </a>
      </div>
    );

  const off = !!blocked;
  const sent = prompt.trim();
  if (pane !== 'main')
    return (
      <div
        ref={rows}
        role="menu"
        onKeyDown={onKeys}
        aria-label={pane === 'tone' ? AI_TEXT_WORDS.changeTone : AI_TEXT_WORDS.translate}
        data-ai-text-menu=""
      >
        <Row icon={<BackIcon />} label={AI_TEXT_WORDS.back} onPick={() => setPane('main')} />
        <div aria-hidden className="mx-1 my-1 h-px bg-slate-200 dark:bg-slate-700" />
        <div className="max-h-64 overflow-y-auto">
          {pane === 'tone'
            ? AI_TEXT_TONES.map((t) => (
                <Row
                  key={t.tone}
                  label={t.label}
                  hint={t.hint}
                  onPick={() => onChoose({ action: 'tone', tone: t.tone })}
                />
              ))
            : languagesFor(typeof navigator === 'undefined' ? undefined : navigator.languages).map(
                (l) => (
                  <Row
                    key={l.code}
                    label={l.name}
                    onPick={() => onChoose({ action: 'translate', language: l.code })}
                  />
                ),
              )}
        </div>
      </div>
    );

  return (
    <div data-ai-text-menu="">
      <form
        className="relative mb-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (sent && !off) onChoose({ action: 'prompt', prompt: sent });
        }}
      >
        <input
          ref={field}
          value={prompt}
          disabled={off}
          maxLength={TEXT_ACTION_PROMPT_MAX}
          aria-label={AI_TEXT_WORDS.promptLabel}
          placeholder={AI_TEXT_WORDS.promptPlaceholder}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            onKeys(e);
            // Typing is the field's, never the editor's shortcuts; Escape still closes the menu.
            if (isComposingKey(e) || e.key !== 'Escape') e.stopPropagation();
          }}
          className="h-9 w-full rounded-md border border-slate-300 bg-white pl-2.5 pr-9 text-[13px] text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/25 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <button
          type="submit"
          aria-label={AI_TEXT_WORDS.send}
          disabled={!sent || off}
          className="absolute right-1 top-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-brand-700 text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-500 dark:bg-brand-600 dark:hover:bg-brand-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
        >
          <SendIcon />
        </button>
      </form>
      {blocked ? (
        <p role="status" className="px-2.5 py-1 text-[12px] text-slate-600 dark:text-slate-300">
          {blocked}
        </p>
      ) : null}
      <div ref={rows} role="menu" aria-label="AI" onKeyDown={onKeys}>
        {AI_TEXT_ROWS.map((r) => (
          <Row
            key={r.action}
            icon={ROW_ICON[r.action]}
            label={r.label}
            disabled={off}
            onPick={() => onChoose({ action: r.action })}
          />
        ))}
        <Row
          icon={<ToneIcon />}
          label={AI_TEXT_WORDS.changeTone}
          more
          opens="tone"
          disabled={off}
          onPick={() => setPane('tone')}
        />
        <Row
          icon={<TranslateIcon />}
          label={AI_TEXT_WORDS.translate}
          more
          opens="translate"
          disabled={off}
          onPick={() => setPane('translate')}
        />
      </div>
      <div aria-hidden className="mx-1 my-1.5 h-px bg-slate-200 dark:bg-slate-700" />
      <div className="px-2 pb-1">
        <AiTextSource />
      </div>
    </div>
  );
}

/** The shared source line, with this feature's allowance. */
export function AiTextSource({
  failure = null,
}: {
  failure?: Parameters<typeof WorkbenchAiSource>[0]['failure'];
}) {
  return (
    <WorkbenchAiSource
      failure={failure}
      // With Pro on AI credits are the limit (019 "Credits first, ceilings behind"): the cost, not the day.
      allowance={
        proOn()
          ? usesAiCredits(AI_CREDIT_COSTS.textAction)
          : `Counts toward your ${ASK_BUILT_IN_PER_PERSON_PER_DAY} built-in AI questions a day.`
      }
    />
  );
}
