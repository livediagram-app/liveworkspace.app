'use client';

// One question as a learner answers it (docs/specs/030-knowledgebase/courses.md "Question styles"): the control for its
// style, Check, then what the api marked: right with the explanation, wrong with only the passage to look at again (the
// api sends no key with a wrong answer, so Try Again is a real try), or Waiting
// for a Short Answer nobody has marked yet and a Sign-off not yet signed. A wrong answer can be tried again; a declined
// Sign-off shows its signer's note and asks again. To its signer, a Sign-off is who is waiting for them (SignOffAsks).
import { track } from '@/lib/telemetry';
import { useMemo, useState } from 'react';
import type { LearnerQuestion, QuestionAnswer, QuestionBody } from '@liveknowledge/api-schema';
import { QUESTION_STYLE_NAMES } from '@liveknowledge/api-schema';
import { Button, lucideGlyph } from '@liveknowledge/ui';
import { lucideLocateFixed, lucideRotateCcw } from '@liveworkspace/icons/lucide';
import { Spinner } from '@liveworkspace/document-editor/components/palette/template-picker-icons';
import { STYLE_ICONS, TickIcon } from './course-icons';
import { SignOffAsks, type SignOffAnswer } from './SignOffAsks';

const ShowMeIcon = lucideGlyph(lucideLocateFixed, 14);
const TryAgainIcon = lucideGlyph(lucideRotateCcw, 14);

const choiceClass = (on: boolean, mark?: 'right' | 'wrong') =>
  `flex w-full cursor-pointer items-center gap-3 disabled:cursor-default rounded-xl border px-4 py-3 text-left text-[14px] transition-colors duration-micro ${
    mark === 'right'
      ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-400/70 dark:bg-emerald-500/10 dark:text-emerald-100'
      : mark === 'wrong'
        ? 'border-red-400 bg-red-50 text-red-900 dark:border-red-400/70 dark:bg-red-500/10 dark:text-red-100'
        : on
          ? 'border-brand-500 bg-brand-50 font-medium text-slate-900 dark:border-brand-400 dark:bg-brand-500/10 dark:text-slate-50'
          : // Once answered, the answers not chosen step back, so nothing still looks pressable.
            'border-slate-200 bg-white text-slate-800 hover:border-slate-300 disabled:opacity-55 disabled:hover:border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:disabled:hover:border-slate-700'
  }`;

function Radio({ on, square = false }: { on: boolean; square?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-4 w-4 shrink-0 items-center justify-center border ${square ? 'rounded' : 'rounded-full'} ${on ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600' : 'border-slate-300 dark:border-slate-600'}`}
    >
      {on ? (
        square ? (
          <TickIcon />
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-slate-900" />
        )
      ) : null}
    </span>
  );
}

/** The learner's draft answer, by style, before they press Check. */
type Draft =
  | { picked: string[] }
  | { value: boolean | null }
  | { order: string[] }
  | { pairs: Record<string, string> }
  | { text: string }
  | { confirmed: boolean }
  | { request: boolean };

function initialDraft(q: LearnerQuestion): Draft {
  const b = q.body;
  switch (b.style) {
    case 'multiple_choice':
    case 'scenario':
    case 'spot_it':
      return { picked: [] };
    case 'true_false':
      return { value: null };
    case 'put_in_order':
      return { order: b.items.map((i) => i.id) };
    case 'match_pairs':
      return { pairs: {} };
    case 'fill_the_gap':
    case 'short_answer':
      return { text: '' };
    case 'confirm_read':
      return { confirmed: false };
    case 'sign_off':
      return { request: false };
  }
}

function answerOf(q: LearnerQuestion, d: Draft): QuestionAnswer | null {
  const s = q.body.style;
  if ((s === 'multiple_choice' || s === 'scenario') && 'picked' in d)
    return d.picked.length ? { style: s, picked: d.picked } : null;
  if (s === 'spot_it' && 'picked' in d)
    return d.picked[0] ? { style: s, picked: d.picked[0] } : null;
  if (s === 'true_false' && 'value' in d)
    return d.value === null ? null : { style: s, value: d.value };
  if (s === 'put_in_order' && 'order' in d) return { style: s, order: d.order };
  if (s === 'match_pairs' && 'pairs' in d && q.body.style === 'match_pairs')
    return q.body.lefts.every((l) => d.pairs[l.id]) ? { style: s, pairs: d.pairs } : null;
  if ((s === 'fill_the_gap' || s === 'short_answer') && 'text' in d)
    return d.text.trim() ? { style: s, text: d.text.trim() } : null;
  if (s === 'confirm_read' && 'confirmed' in d)
    return d.confirmed ? { style: s, confirmed: true } : null;
  if (s === 'sign_off') return { style: s, request: true };
  return null;
}

/** Whether an option was right, from the key the api sent with the learner's own answer. */
function rightIds(key: QuestionBody | undefined): Set<string> {
  if (!key) return new Set();
  if (key.style === 'multiple_choice' || key.style === 'scenario') return new Set(key.correct);
  if (key.style === 'spot_it') return new Set([key.correct]);
  return new Set();
}

export function QuestionAnswer({
  question,
  number,
  busy,
  onAnswer,
  onShowMe,
  onSignOff,
  signing = null,
}: {
  question: LearnerQuestion;
  number: number;
  busy: boolean;
  onAnswer: (answer: QuestionAnswer) => void;
  /** Scrolls the page to the passage and lights it. */
  onShowMe?: () => void;
  /** A Sign-off the caller signs: Signed Off or Decline on one learner's ask. */
  onSignOff?: (answer: SignOffAnswer) => void;
  /** The ask being signed off or declined now. */
  signing?: string | null;
}) {
  const [retrying, setRetrying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => initialDraft(question));
  const mine = retrying ? undefined : question.mine;
  const Icon = STYLE_ICONS[question.body.style];
  const answer = answerOf(question, draft);
  const right = useMemo(() => rightIds(mine?.key), [mine?.key]);
  const picked = mine
    ? 'picked' in mine.answer
      ? Array.isArray(mine.answer.picked)
        ? mine.answer.picked
        : [mine.answer.picked]
      : []
    : 'picked' in draft
      ? draft.picked
      : [];
  const locked = !!mine || busy;

  // Trying again stays on until the new mark arrives (the parent keys this question by its answer's time, so the new
  // answer mounts it afresh): the wrong answer before it never flashes back while the check runs.
  const press = () => {
    if (!answer) return;
    setChecking(true);
    onAnswer(answer);
  };
  // One answer to pick (True or False, a single choice, Scenario, Spot It): picking it is the answer, no Check
  // (Thomas, 2026-12-15).
  const oneTap =
    question.body.style === 'true_false' ||
    question.body.style === 'scenario' ||
    question.body.style === 'spot_it' ||
    (question.body.style === 'multiple_choice' && !(question.body as { multi?: boolean }).multi);
  const pick = (next: Draft) => {
    setDraft(next);
    if (!oneTap) return;
    const a = answerOf(question, next);
    if (!a) return;
    setChecking(true);
    onAnswer(a);
  };

  const body = question.body;
  // The signer's own Sign-off: who is waiting for them, never an ask of their own.
  if (body.style === 'sign_off' && question.waiting && onSignOff)
    return (
      <section
        aria-label={`Question ${number}`}
        data-sign-off-signer=""
        className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900"
      >
        <p className="flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400">
          <span aria-hidden className="text-brand-700 dark:text-brand-300">
            <Icon />
          </span>
          <span className="sr-only">{QUESTION_STYLE_NAMES[body.style]}: </span>
          You sign this off.
        </p>
        <h3 className="mt-2 text-[17px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
          {question.prompt}
        </h3>
        <div className="mt-4">
          <SignOffAsks
            asks={question.waiting}
            what={body.what}
            busy={signing}
            onAnswer={onSignOff}
          />
        </div>
      </section>
    );
  const declined = body.style === 'sign_off' && mine?.mark === 'wrong';
  const control = (() => {
    switch (body.style) {
      case 'multiple_choice':
      case 'scenario':
      case 'spot_it': {
        const options = body.style === 'spot_it' ? body.passages : body.options;
        const multi = body.style === 'multiple_choice' && body.multi;
        return (
          <div
            role={multi ? 'group' : 'radiogroup'}
            aria-label="Answers"
            className="flex flex-col gap-2"
          >
            {body.style === 'scenario' ? (
              <p className="mb-1 rounded-xl bg-slate-50 px-4 py-3 text-[14px] italic leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                {body.scenario}
              </p>
            ) : null}
            {options.map((o) => {
              const on = picked.includes(o.id);
              // With the key (a right answer) every right one shows; without it (a wrong one) only the pick, as wrong,
              // so the right answer is never given away.
              const mark = mine?.key
                ? right.has(o.id)
                  ? 'right'
                  : on
                    ? 'wrong'
                    : undefined
                : mine?.mark === 'wrong' && on
                  ? 'wrong'
                  : undefined;
              return (
                <button
                  key={o.id}
                  type="button"
                  role={multi ? 'checkbox' : 'radio'}
                  aria-checked={on}
                  disabled={locked}
                  className={choiceClass(on, mark)}
                  onClick={() =>
                    multi
                      ? setDraft((d) =>
                          'picked' in d
                            ? {
                                picked: d.picked.includes(o.id)
                                  ? d.picked.filter((x) => x !== o.id)
                                  : [...d.picked, o.id],
                              }
                            : d,
                        )
                      : pick({ picked: [o.id] })
                  }
                >
                  <Radio on={on} square={multi} />
                  <span className={body.style === 'spot_it' ? 'italic' : ''}>{o.text}</span>
                </button>
              );
            })}
          </div>
        );
      }
      case 'true_false': {
        const value =
          mine && mine.answer.style === 'true_false'
            ? mine.answer.value
            : 'value' in draft
              ? draft.value
              : null;
        const key = mine?.key?.style === 'true_false' ? mine.key.correct : undefined;
        return (
          <div role="radiogroup" aria-label="True or false" className="grid grid-cols-2 gap-2">
            {[true, false].map((v) => {
              const mark =
                key === undefined
                  ? mine?.mark === 'wrong' && value === v
                    ? 'wrong'
                    : undefined
                  : v === key
                    ? 'right'
                    : value === v
                      ? 'wrong'
                      : undefined;
              return (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={value === v}
                  disabled={locked}
                  className={`${choiceClass(value === v, mark)} justify-center font-medium`}
                  onClick={() => pick({ value: v })}
                >
                  {v ? 'True' : 'False'}
                </button>
              );
            })}
          </div>
        );
      }
      case 'put_in_order': {
        const order =
          mine && mine.answer.style === 'put_in_order'
            ? mine.answer.order
            : 'order' in draft
              ? draft.order
              : [];
        const byId = new Map(body.items.map((i) => [i.id, i.text]));
        const key = mine?.key?.style === 'put_in_order' ? mine.key.items.map((i) => i.id) : null;
        const move = (from: number, to: number) =>
          setDraft((d) => {
            if (!('order' in d) || to < 0 || to >= d.order.length) return d;
            const next = [...d.order];
            const [item] = next.splice(from, 1);
            next.splice(to, 0, item!);
            return { order: next };
          });
        return (
          <ol className="flex flex-col gap-2" aria-label="Put these in order">
            {order.map((id, i) => (
              <li
                key={id}
                className={`${choiceClass(false, key ? (byId.get(key[i] ?? '') === byId.get(id) ? 'right' : 'wrong') : undefined)} cursor-default`}
              >
                <span className="w-5 text-center text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                  {i + 1}
                </span>
                <span className="flex-1">{byId.get(id)}</span>
                {!locked ? (
                  <span className="flex gap-1">
                    <button
                      type="button"
                      className="rounded-md px-2 py-1 text-[12px] text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      disabled={i === 0}
                      aria-label={`Move ${byId.get(id)} up`}
                      onClick={() => move(i, i - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="rounded-md px-2 py-1 text-[12px] text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      disabled={i === order.length - 1}
                      aria-label={`Move ${byId.get(id)} down`}
                      onClick={() => move(i, i + 1)}
                    >
                      ↓
                    </button>
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        );
      }
      case 'match_pairs': {
        const pairs =
          mine && mine.answer.style === 'match_pairs'
            ? mine.answer.pairs
            : 'pairs' in draft
              ? draft.pairs
              : {};
        const meaning = (id: string | undefined) =>
          body.rights.find((r) => r.id === id)?.text.trim();
        return (
          <div className="flex flex-col gap-2">
            {body.lefts.map((left) => (
              <label
                key={left.id}
                className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_1fr]"
              >
                <span className="text-[14px] font-medium text-slate-800 dark:text-slate-100">
                  {left.text}
                </span>
                <select
                  disabled={locked}
                  value={pairs[left.id] ?? ''}
                  onChange={(e) =>
                    setDraft((d) =>
                      'pairs' in d ? { pairs: { ...d.pairs, [left.id]: e.target.value } } : d,
                    )
                  }
                  className={`h-10 rounded-lg border bg-white px-3 text-[14px] dark:bg-slate-900 ${mine?.key ? (meaning(pairs[left.id]) === meaning(left.id) ? 'border-emerald-500' : 'border-red-400') : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <option value="">Choose…</option>
                  {body.rights.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.text}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        );
      }
      case 'fill_the_gap':
      case 'short_answer': {
        const text =
          mine && 'text' in mine.answer ? mine.answer.text : 'text' in draft ? draft.text : '';
        const Field = body.style === 'short_answer' ? 'textarea' : 'input';
        return (
          <Field
            aria-label="Your answer"
            disabled={locked}
            value={text}
            maxLength={body.style === 'short_answer' ? 1000 : 200}
            rows={body.style === 'short_answer' ? 3 : undefined}
            placeholder={
              body.style === 'short_answer' ? 'Write a sentence or two' : 'Type the missing word'
            }
            onChange={(e) => setDraft({ text: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        );
      }
      case 'confirm_read': {
        const on = !!mine || ('confirmed' in draft && draft.confirmed);
        return (
          <button
            type="button"
            role="checkbox"
            aria-checked={on}
            disabled={locked}
            className={choiceClass(on)}
            onClick={() => setDraft({ confirmed: !on })}
          >
            <Radio on={on} square />
            I’ve read this page and understood it.
          </button>
        );
      }
      case 'sign_off':
        return (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-[14px] leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
            <strong className="font-semibold">{body.signerName ?? 'Someone'}</strong> confirms:{' '}
            {body.what}
          </p>
        );
    }
  })();

  // The passage once the answer is marked (never while it waits).
  const showable = !!question.passage && !!mine && mine.mark !== 'waiting';
  const verdict = mine ? (
    <div
      role="status"
      className={`mt-4 rounded-xl px-4 py-3 text-[14px] leading-relaxed ${
        mine.mark === 'right'
          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-100'
          : declined
            ? // Not a wrong answer: something still to do, then ask again.
              'bg-amber-50 text-amber-950 dark:bg-amber-400/10 dark:text-amber-100'
            : mine.mark === 'wrong'
              ? 'bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-100'
              : 'bg-slate-50 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
      }`}
    >
      <p className="font-semibold">
        {mine.mark === 'right'
          ? body.style === 'sign_off'
            ? `Signed off by ${body.signerName ?? 'your signer'}.`
            : 'That’s right.'
          : declined
            ? 'Not signed off yet.'
            : mine.mark === 'wrong'
              ? 'Not quite.'
              : body.style === 'sign_off'
                ? `Asked. Waiting for ${body.signerName ?? 'them'} to sign off.`
                : 'Sent. Waiting to be marked.'}
      </p>
      {declined ? (
        <p className="mt-1">
          {mine.note ? (
            <>
              <span className="font-medium">{body.signerName ?? 'Your signer'}:</span> “{mine.note}”
            </>
          ) : (
            `${body.signerName ?? 'Your signer'} declined it for now. Ask again once it’s done.`
          )}
        </p>
      ) : mine.mark === 'wrong' ? (
        <p className="mt-1">
          {question.passage
            ? 'Have another look at this part of the page, then try again.'
            : 'Have another look at the page, then try again.'}
        </p>
      ) : null}
      {question.explanation && mine.mark === 'right' ? (
        <p className="mt-1">{question.explanation}</p>
      ) : null}
      {question.passage && mine.mark !== 'waiting' ? (
        <blockquote className="mt-2 border-l border-current/30 pl-3 italic opacity-90">
          “{question.passage}”
        </blockquote>
      ) : null}
      {/* Show Me and Try Again, one row of the same buttons. */}
      {(showable && onShowMe) || mine.mark === 'wrong' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {showable && onShowMe ? (
            <Button variant="secondary" size="xs" onClick={onShowMe}>
              <ShowMeIcon />
              <span>Show Me</span>
            </Button>
          ) : null}
          {declined ? (
            // Asking again is the answer itself: the new ask mounts this question afresh, waiting.
            <Button
              variant="secondary"
              size="xs"
              busy={checking && busy}
              disabled={busy && !checking}
              onClick={() => {
                track('UI', 'Used', 'QuestionRetried');
                setChecking(true);
                onAnswer({ style: 'sign_off', request: true });
              }}
            >
              {checking && busy ? <Spinner /> : <TryAgainIcon />}
              <span>Ask Again</span>
            </Button>
          ) : mine.mark === 'wrong' ? (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                track('UI', 'Used', 'QuestionRetried');
                setDraft(initialDraft(question));
                setRetrying(true);
              }}
            >
              <TryAgainIcon />
              <span>Try Again</span>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <section
      aria-label={`Question ${number}`}
      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/70 dark:bg-slate-900"
    >
      <p className="flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400">
        <span aria-hidden className="text-brand-700 dark:text-brand-300">
          <Icon />
        </span>
        <span className="sr-only">{QUESTION_STYLE_NAMES[body.style]}: </span>
        {learnerHint(body)}
      </p>
      <h3 className="mt-2 text-[17px] font-semibold leading-snug text-slate-900 dark:text-slate-50">
        {question.prompt}
      </h3>
      <div className="mt-4">{control}</div>
      {verdict}
      {!mine && oneTap && checking && busy ? (
        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400">
          <Spinner />
          Checking…
        </p>
      ) : null}
      {!mine && !oneTap ? (
        <div className="mt-4 flex justify-end">
          <Button
            variant="primary"
            size="sm"
            busy={checking && busy}
            disabled={!answer || (busy && !checking)}
            onClick={press}
          >
            {checking && busy ? <Spinner /> : null}
            {body.style === 'sign_off'
              ? 'Ask for Sign-off'
              : body.style === 'confirm_read'
                ? 'Confirm'
                : 'Check'}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

/** What to do, in the learner's words: the style's name means little to someone answering. */
function learnerHint(body: { style: string; multi?: boolean }): string {
  switch (body.style) {
    case 'multiple_choice':
      return body.multi ? 'Choose every right answer.' : 'Choose one answer.';
    case 'true_false':
      return 'True or false?';
    case 'scenario':
      return 'Choose what you would do.';
    case 'put_in_order':
      return 'Put these in order.';
    case 'match_pairs':
      return 'Match each one to its pair.';
    case 'fill_the_gap':
      return 'Type the missing word.';
    case 'short_answer':
      return 'Answer in a sentence or two.';
    case 'spot_it':
      return 'Choose the passage that answers it.';
    case 'sign_off':
      return 'Someone confirms this with you.';
    default:
      return '';
  }
}
