'use client';

// Writing one question (docs/specs/030-knowledgebase/courses.md "Writing questions"): its prompt, the answers its style
// takes and which are right, an explanation shown after answering, and the passage on the page it is about. The same
// check the api makes (questionBodyProblem) says what is missing before Save.
import { useRowMotion } from '@liveworkspace/workbench/hooks/ui/useRowMotion';
import { useId, useState } from 'react';
import {
  QUESTION_OPTIONS_MAX,
  QUESTION_STYLE_NAMES,
  questionBodyProblem,
  type Choice,
  type QuestionBody,
  type QuestionStyle,
} from '@liveknowledge/api-schema';
import { Button, Switch } from '@liveknowledge/ui';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { AddIcon, CloseIcon, RemoveIcon, STYLE_ICONS, TickIcon } from './course-icons';

export type QuestionDraft = {
  prompt: string;
  explanation: string;
  passage: string;
  body: QuestionBody;
};

let seq = 0;
const nid = () => `o${Date.now().toString(36)}${(seq++).toString(36)}`;
const blank = (n: number): Choice[] => Array.from({ length: n }, () => ({ id: nid(), text: '' }));

export function emptyBody(style: QuestionStyle): QuestionBody {
  switch (style) {
    case 'multiple_choice':
      return { style, options: blank(3), correct: [], multi: false };
    case 'scenario':
      return { style, scenario: '', options: blank(3), correct: [] };
    case 'true_false':
      return { style, correct: true };
    case 'put_in_order':
      return { style, items: blank(3) };
    case 'match_pairs':
      return { style, pairs: [0, 1, 2].map(() => ({ id: nid(), left: '', right: '' })) };
    case 'fill_the_gap':
      return { style, accepted: [''] };
    case 'short_answer':
      return { style, model: '' };
    case 'spot_it':
      return { style, passages: blank(3), correct: '' };
    case 'confirm_read':
      return { style };
    case 'sign_off':
      return { style, signer: '', what: '' };
  }
}

const INPUT =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[14px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const LABEL = 'text-[12px] font-semibold text-slate-600 dark:text-slate-300';
const HINT = '-mb-1 text-[12.5px] text-slate-500 dark:text-slate-400';

function ChoiceRows({
  items,
  correct,
  multi,
  onChange,
  onCorrect,
  placeholder,
  ordered = false,
}: {
  items: Choice[];
  correct?: string[];
  multi?: boolean;
  onChange: (items: Choice[]) => void;
  onCorrect?: (ids: string[]) => void;
  placeholder: string;
  ordered?: boolean;
}) {
  // Answers come and go by sliding (motion.md "Rows that come and go"); rows pad their own foot, not a list gap.
  const motion = useRowMotion();
  return (
    <div className="flex flex-col">
      {items.map((item, i) => (
        <div key={item.id} {...motion.rowProps(i)}>
          <div className="flex items-center gap-2 pb-2">
            {onCorrect ? (
              <button
                type="button"
                role={multi ? 'checkbox' : 'radio'}
                aria-checked={correct?.includes(item.id) ?? false}
                aria-label={`Answer ${i + 1} is right`}
                onClick={() =>
                  onCorrect(
                    multi
                      ? correct?.includes(item.id)
                        ? correct.filter((c) => c !== item.id)
                        : [...(correct ?? []), item.id]
                      : [item.id],
                  )
                }
                className={`flex size-5 shrink-0 items-center justify-center border motion-safe:transition-colors motion-safe:duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${multi ? 'rounded' : 'rounded-full'} ${correct?.includes(item.id) ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500' : 'border-slate-300 hover:border-emerald-500 dark:border-slate-600 dark:hover:border-emerald-400'}`}
              >
                {correct?.includes(item.id) ? <TickIcon /> : null}
              </button>
            ) : ordered ? (
              <span className="w-5 text-center text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                {i + 1}
              </span>
            ) : null}
            <input
              className={INPUT}
              value={item.text}
              placeholder={`${placeholder} ${i + 1}`}
              aria-label={`${placeholder} ${i + 1}`}
              onChange={(e) =>
                onChange(items.map((x) => (x.id === item.id ? { ...x, text: e.target.value } : x)))
              }
            />
            <button
              type="button"
              aria-label={`Remove ${placeholder.toLowerCase()} ${i + 1}`}
              disabled={items.length <= 2}
              onClick={() => motion.leave(i, () => onChange(items.filter((x) => x.id !== item.id)))}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30 dark:hover:bg-slate-800"
            >
              <RemoveIcon />
            </button>
          </div>
        </div>
      ))}
      {items.length < QUESTION_OPTIONS_MAX ? (
        <button
          type="button"
          className="flex items-center gap-1.5 self-start rounded-md px-2 py-1 text-[13px] font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10"
          onClick={() => {
            motion.enter(items.length);
            onChange([...items, { id: nid(), text: '' }]);
          }}
        >
          <AddIcon />
          Add {placeholder}
        </button>
      ) : null}
    </div>
  );
}

export function QuestionEditor({
  initial,
  people,
  pageTitle,
  quote,
  busy,
  onSave,
  onCancel,
}: {
  initial: QuestionDraft;
  /** Words just selected on the page beside the editor, to quote as the passage. */
  quote?: { text: string; at: number };
  people: readonly { id: string; name: string }[];
  pageTitle: string;
  busy: boolean;
  onSave: (draft: QuestionDraft) => void;
  onCancel: () => void;
}) {
  const pairMotion = useRowMotion();
  const [d, setD] = useState<QuestionDraft>(initial);
  const [tried, setTried] = useState(false);
  // A new selection on the page lands in the passage (courses.md "Writing questions"), once each.
  const [quoted, setQuoted] = useState(quote?.at);
  if (quote && quote.at !== quoted) {
    setQuoted(quote.at);
    setD((x) => ({ ...x, passage: cutText(quote.text, 500) }));
  }
  const promptId = useId();
  const body = d.body;
  const setBody = (b: QuestionBody) => setD((x) => ({ ...x, body: b }));
  const problem = !d.prompt.trim() ? 'Write the question.' : questionBodyProblem(body);
  const Icon = STYLE_ICONS[body.style];

  const fields = (() => {
    switch (body.style) {
      case 'multiple_choice':
        return (
          <>
            <p className={HINT}>
              {body.multi ? 'Tick every right answer.' : 'Choose the right answer with the circle.'}
            </p>
            <ChoiceRows
              items={body.options}
              correct={body.correct}
              multi={body.multi}
              placeholder="Answer"
              onChange={(options) =>
                setBody({
                  ...body,
                  options,
                  correct: body.correct.filter((c) => options.some((o) => o.id === c)),
                })
              }
              onCorrect={(correct) => setBody({ ...body, correct })}
            />
            <div className="flex items-center gap-2.5">
              <Switch
                checked={body.multi}
                size="sm"
                label="More than one answer is right"
                onChange={(multi) =>
                  setBody({
                    ...body,
                    multi,
                    correct: multi ? body.correct : body.correct.slice(0, 1),
                  })
                }
              />
              <span aria-hidden className="text-[13px] text-slate-700 dark:text-slate-200">
                More than one answer is right
              </span>
            </div>
          </>
        );
      case 'scenario':
        return (
          <>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>The situation</span>
              <textarea
                className={INPUT}
                rows={3}
                value={body.scenario}
                placeholder="A customer asks for a refund 40 days after buying…"
                onChange={(e) => setBody({ ...body, scenario: e.target.value })}
              />
            </label>
            <span className={LABEL}>What could they do? Mark the right one.</span>
            <ChoiceRows
              items={body.options}
              correct={body.correct}
              placeholder="Choice"
              onChange={(options) =>
                setBody({
                  ...body,
                  options,
                  correct: body.correct.filter((c) => options.some((o) => o.id === c)),
                })
              }
              onCorrect={(correct) => setBody({ ...body, correct })}
            />
          </>
        );
      case 'true_false':
        return (
          <div role="radiogroup" aria-label="The statement is" className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={body.correct === v}
                onClick={() => setBody({ ...body, correct: v })}
                className={`rounded-lg border px-3 py-2 text-[14px] font-medium ${body.correct === v ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-100' : 'border-slate-200 dark:border-slate-700'}`}
              >
                It’s {v ? 'True' : 'False'}
              </button>
            ))}
          </div>
        );
      case 'put_in_order':
        return (
          <>
            <span className={LABEL}>
              The steps, in the right order. Learners see them shuffled.
            </span>
            <ChoiceRows
              items={body.items}
              placeholder="Step"
              ordered
              onChange={(items) => setBody({ ...body, items })}
            />
          </>
        );
      case 'match_pairs':
        return (
          <div className="flex flex-col">
            <span className={`${LABEL} pb-2`}>
              Each term and what it means. Learners see the meanings shuffled.
            </span>
            {body.pairs.map((p, i) => (
              <div key={p.id} {...pairMotion.rowProps(i)}>
                <div className="grid grid-cols-[1fr_1fr_auto] gap-2 pb-2">
                  <input
                    className={INPUT}
                    value={p.left}
                    placeholder={`Term ${i + 1}`}
                    aria-label={`Term ${i + 1}`}
                    onChange={(e) =>
                      setBody({
                        ...body,
                        pairs: body.pairs.map((x) =>
                          x.id === p.id ? { ...x, left: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <input
                    className={INPUT}
                    value={p.right}
                    placeholder="Means"
                    aria-label={`Meaning ${i + 1}`}
                    onChange={(e) =>
                      setBody({
                        ...body,
                        pairs: body.pairs.map((x) =>
                          x.id === p.id ? { ...x, right: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Remove pair ${i + 1}`}
                    disabled={body.pairs.length <= 2}
                    onClick={() =>
                      pairMotion.leave(i, () =>
                        setBody({ ...body, pairs: body.pairs.filter((x) => x.id !== p.id) }),
                      )
                    }
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                  >
                    <RemoveIcon />
                  </button>
                </div>
              </div>
            ))}
            {body.pairs.length < 6 ? (
              <button
                type="button"
                className="flex items-center gap-1.5 self-start rounded-md px-2 py-1 text-[13px] font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-300"
                onClick={() => {
                  pairMotion.enter(body.pairs.length);
                  setBody({ ...body, pairs: [...body.pairs, { id: nid(), left: '', right: '' }] });
                }}
              >
                <AddIcon />
                Add Pair
              </button>
            ) : null}
          </div>
        );
      case 'fill_the_gap':
        return (
          <label className="flex flex-col gap-1">
            <span className={LABEL}>
              Accepted answers, one a line (case and spacing are ignored). Write ___ in the question
              where the gap is.
            </span>
            <textarea
              className={INPUT}
              rows={2}
              value={body.accepted.join('\n')}
              placeholder="30 days"
              onChange={(e) => setBody({ ...body, accepted: e.target.value.split('\n') })}
              onBlur={() =>
                setBody({ ...body, accepted: body.accepted.map((a) => a.trim()).filter(Boolean) })
              }
            />
          </label>
        );
      case 'short_answer':
        return (
          <label className="flex flex-col gap-1">
            <span className={LABEL}>
              A model answer. AI marks against it when AI Marking is on; otherwise you mark it in
              Results.
            </span>
            <textarea
              className={INPUT}
              rows={3}
              value={body.model}
              onChange={(e) => setBody({ ...body, model: e.target.value })}
            />
          </label>
        );
      case 'spot_it':
        return (
          <>
            <span className={LABEL}>
              Passages from the page. Mark the one that answers the question.
            </span>
            <ChoiceRows
              items={body.passages}
              correct={body.correct ? [body.correct] : []}
              placeholder="Passage"
              onChange={(passages) => setBody({ ...body, passages })}
              onCorrect={(ids) => setBody({ ...body, correct: ids[0] ?? '' })}
            />
          </>
        );
      case 'confirm_read':
        return (
          <p className="text-[13px] text-slate-600 dark:text-slate-300">
            Learners tick that they read and understood the page. Nothing to mark.
          </p>
        );
      case 'sign_off':
        return (
          <>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Who signs off</span>
              <select
                className={INPUT}
                value={body.signer}
                onChange={(e) =>
                  setBody({
                    ...body,
                    signer: e.target.value,
                    signerName: people.find((p) => p.id === e.target.value)?.name,
                  })
                }
              >
                <option value="">Choose a person…</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>What they confirm</span>
              <input
                className={INPUT}
                value={body.what}
                placeholder="They set up two-factor sign-in on their laptop."
                onChange={(e) => setBody({ ...body, what: e.target.value })}
              />
            </label>
          </>
        );
    }
  })();

  return (
    <section
      aria-label="Question"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
          <Icon />
        </span>
        <h3 className="flex-1 text-[14px] font-semibold text-slate-900 dark:text-slate-50">
          {QUESTION_STYLE_NAMES[body.style]}
        </h3>
        <button
          type="button"
          aria-label="Close"
          onClick={onCancel}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <CloseIcon />
        </button>
      </div>
      <label className="flex flex-col gap-1" htmlFor={promptId}>
        <span className={LABEL}>Question</span>
        <textarea
          id={promptId}
          className={INPUT}
          rows={2}
          maxLength={300}
          value={d.prompt}
          placeholder={`What should people know from ${pageTitle}?`}
          onChange={(e) => setD({ ...d, prompt: e.target.value })}
        />
      </label>
      {fields}
      <label className="flex flex-col gap-1">
        <span className={LABEL}>Why, shown after answering (optional)</span>
        <textarea
          className={INPUT}
          rows={2}
          placeholder="Explain the right answer, in the page’s words."
          maxLength={500}
          value={d.explanation}
          onChange={(e) => setD({ ...d, explanation: e.target.value })}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={LABEL}>The words on the page it’s about (optional)</span>
        <textarea
          className={INPUT}
          rows={2}
          maxLength={500}
          placeholder="Select words on the page to quote them here."
          value={d.passage}
          onChange={(e) => setD({ ...d, passage: e.target.value })}
        />
      </label>
      {tried && problem ? (
        <p role="alert" className="text-[13px] font-medium text-red-700 dark:text-red-300">
          {problem}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="sm"
          disabled={busy}
          onClick={() => {
            setTried(true);
            if (!problem) onSave(d);
          }}
        >
          Save Question
        </Button>
      </div>
    </section>
  );
}
