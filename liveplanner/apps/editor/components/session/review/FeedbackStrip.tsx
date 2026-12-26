'use client';

// Sprint Review's feedback box above the action bar (docs/specs/026-plan/session-tabs.md "Sprint Review"): one text
// box and Add Feedback, saving the text as a Review Feedback comment on the real card, with how many the card holds
// beside it. Enter adds, Shift+Enter a new line. For whoever may comment; a Viewer sees the count alone. Stand-up's
// comment strip is the same strip in its own words, with no count (a Viewer then sees nothing). On a phone held
// sideways it folds into a button at the start of the action bar's row (session-tabs.md "The action bar"; SessionFoot
// lays the two side by side), and the box opens as a sheet over the card's foot.
import { isComposingKey } from '@liveworkspace/ui';
import { lucideMessageSquareText, lucideX } from '@liveworkspace/icons/lucide';
import { Tooltip, lucideGlyph } from '@liveplanner/ui';
import { useRef, useState } from 'react';
import { useAutoHeight } from '@liveworkspace/workbench/hooks/ui/useAutoHeight';
import { useIsLandscapePhone } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { THREAD_COMMENT_TEXT_MAX } from '@liveplanner/project';
import { secondary } from '../session-bar-styles';
import { keepStripDraft, stripDraft } from '../strip-drafts';

const StripIcon = lucideGlyph(lucideMessageSquareText, 15);
const CloseIcon = lucideGlyph(lucideX, 15);

const HEADING =
  'shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
// The box grows with its text up to about four lines.
const BOX_MAX_PX = 96;

// What the strip says: its heading, the box's hint ({ref} the card's number) and name, and its button (in full, and
// short on a phone).
export type StripWords = {
  heading: string;
  placeholder: string;
  name: string;
  add: string;
  addShort: string;
};
const FEEDBACK_WORDS: StripWords = {
  heading: 'Feedback',
  placeholder: 'What did the room think?',
  name: 'Feedback on',
  add: 'Add Feedback',
  addShort: 'Add',
};

export function FeedbackStrip({
  cardRef,
  count,
  canAdd,
  onAdd,
  words = FEEDBACK_WORDS,
  draftKey,
}: {
  // The card's number as people see it ("WI-47"), for the box's name.
  cardRef: string;
  // How many Review Feedback comments the card holds; absent: no count.
  count?: number;
  words?: StripWords;
  canAdd: boolean;
  // The card's own id, which its unsent words are kept under (strip-drafts.ts).
  draftKey: string;
  // Saves the text; whether it was kept (the box empties only then).
  onAdd: (text: string) => Promise<boolean>;
}) {
  const [text, setShown] = useState(() => stripDraft(draftKey));
  const setText = (next: string) => {
    setShown(next);
    keepStripDraft(draftKey, next);
  };
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useAutoHeight(box, text, { px: BOX_MAX_PX });
  const countWords = count ? `${count} so far` : 'None yet';
  const add = async (): Promise<boolean> => {
    if (!text.trim() || busy) return false;
    const sent = text;
    setBusy(true);
    const kept = await onAdd(sent);
    setBusy(false);
    if (!kept) return false;
    // Only what was sent goes: words typed since stay.
    const now = stripDraft(draftKey);
    setText(now.startsWith(sent) ? now.slice(sent.length).trimStart() : now);
    return true;
  };
  const sideways = useIsLandscapePhone();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  if (!canAdd && count === undefined) return null;
  const fold = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  // The box and its Add, in the strip or in the folded strip's sheet.
  const boxAndAdd = (
    <>
      <textarea
        ref={box}
        rows={1}
        value={text}
        maxLength={THREAD_COMMENT_TEXT_MAX}
        aria-label={`${words.name} ${cardRef}`}
        placeholder={words.placeholder.replace('{ref}', cardRef)}
        // The sheet opens to type in (the strip itself never takes focus by itself).
        autoFocus={sideways}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && sideways) {
            e.stopPropagation();
            fold();
          } else if (e.key === 'Enter' && !e.shiftKey && !isComposingKey(e)) {
            e.preventDefault();
            void add().then((kept) => {
              if (kept && sideways) fold();
            });
          }
        }}
        className="min-h-9 min-w-0 flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-500 focus-visible:border-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:placeholder:text-slate-400"
      />
      <button
        type="button"
        onClick={() =>
          void add().then((kept) => {
            if (kept && sideways) fold();
          })
        }
        disabled={!text.trim() || busy}
        className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <span className="max-sm:hidden">{words.add}</span>
        <span className="sm:hidden">{words.addShort}</span>
      </button>
    </>
  );
  if (sideways && canAdd)
    return (
      <div
        data-feedback-strip=""
        data-strip-folded=""
        data-strip-words={words.heading}
        className="flex shrink-0 items-center border-t border-slate-200 bg-white/95 py-3 pl-4 dark:border-slate-800 dark:bg-slate-900/95"
      >
        <Tooltip label={words.heading}>
          <button
            ref={toggle}
            type="button"
            aria-label={count ? `${words.heading}, ${count} so far` : words.heading}
            aria-expanded={open}
            aria-haspopup="dialog"
            onClick={() => setOpen((o) => !o)}
            // A square icon button, as the phone's other secondary actions (session-bar-styles `compact`), so the
            // action bar beside it keeps its one row.
            className={`${secondary} relative w-10 shrink-0 justify-center px-0`}
          >
            <StripIcon aria-hidden />
            {count ? (
              <span
                aria-hidden
                data-feedback-count={count}
                className="absolute -right-1.5 -top-1.5 min-w-4 rounded-full bg-brand-700 px-1 text-center text-[10px] font-semibold leading-4 tabular-nums text-white dark:bg-brand-600"
              >
                <span className="text-optical-centre">{count}</span>
              </span>
            ) : null}
          </button>
        </Tooltip>
        {open ? (
          <div
            role="dialog"
            aria-label={`${words.name} ${cardRef}`}
            data-strip-sheet=""
            className="absolute inset-x-3 bottom-full z-20 mb-2 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
          >
            {boxAndAdd}
            <button
              type="button"
              aria-label="Close"
              onClick={fold}
              className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <CloseIcon aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    );
  return (
    <div
      data-feedback-strip=""
      data-strip-words={words.heading}
      className="flex shrink-0 items-start gap-3 border-t border-slate-200 bg-white px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900"
    >
      {canAdd ? (
        <>
          <span className={`${HEADING} mt-2.5 max-sm:hidden`}>{words.heading}</span>
          {boxAndAdd}
        </>
      ) : null}
      {count === undefined ? null : (
        <span
          role="status"
          data-feedback-count={count}
          className={`shrink-0 text-[12px] text-slate-500 dark:text-slate-400 ${canAdd ? 'mt-2.5' : 'py-1'}`}
        >
          {canAdd ? countWords : `Feedback: ${countWords.toLowerCase()}`}
        </span>
      )}
    </div>
  );
}
