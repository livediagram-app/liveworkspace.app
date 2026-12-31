'use client';

// Your Own Key, set up step by step (liveworkspace/docs/specs/003-accounts/ai-keys.md "Settings"): choose a company,
// get a key, paste it, check it, done, opened in place, one step at a time, each finished one folded to a line with
// Change. The key field is write-only: what is typed lives in this field's state alone, goes out once in the save and
// is cleared in the same turn, whatever the answer. No <form> and no password field, so no browser offers to save it.

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { lucideCheck, lucideClipboardPaste, lucideExternalLink } from '@liveworkspace/icons/lucide';
import { Button, Select, isComposingKey, lucideGlyph } from '@liveworkspace/ui';
import { AI_KEY_HELP } from '../../ai-source/KeyHelpLinks';
import { BUTTON, INPUT } from '../account-ui';
import { accountErrorMessage } from '../errors';
import { Callout, LINK_AS_BUTTON, LINK_BUTTON, RadioCards } from './ai-bits';
import {
  COMPANY,
  PROVIDER_PAGES,
  costNote,
  keySteps,
  refusalWords,
  whoCanUse,
  wrongCompany,
} from './ai-words';
import { AiMark } from '../../ai-source/marks';
import type { AiKeyState, AiProviderChoice, AiProviderId } from './ai-keys';

const CheckGlyph = /* @__PURE__ */ lucideGlyph(lucideCheck, 14);
const PasteGlyph = /* @__PURE__ */ lucideGlyph(lucideClipboardPaste, 16);
const OpenGlyph = /* @__PURE__ */ lucideGlyph(lucideExternalLink, 14);

type Step = 1 | 2 | 3 | 4 | 5;

const STEP_NAMES: Readonly<Record<Step, string>> = {
  1: 'Choose a company',
  2: 'Get a key',
  3: 'Paste it',
  4: 'Check it',
  5: 'Done',
};

export type SaveBody = { provider: AiProviderId; model: string; key: string };
/** A save's outcome: done, or the refusal's code. */
export type SaveResult = { ok: true } | { ok: false; error: string };

export function KeySetup({
  providers,
  initial,
  replacing = false,
  space,
  alone,
  onSave,
  onCancel,
  onDone,
}: {
  providers: readonly AiProviderChoice[];
  // The key in place now, when replacing it: the company and model start on its.
  initial: AiKeyState | null;
  // Replace Key: steps 3 to 5 only, the current key kept until the new one passes.
  replacing?: boolean;
  // The space whose key it is, for the words.
  space: string;
  // A My Work nobody else has been added to, for who can use the key.
  alone: boolean;
  onSave: (body: SaveBody) => Promise<SaveResult>;
  onCancel: (() => void) | null;
  onDone: () => void;
}) {
  const first = providers[0]?.id ?? 'anthropic';
  const [providerId, setProviderId] = useState<AiProviderId>(initial?.provider ?? first);
  const provider = providers.find((p) => p.id === providerId);
  const [model, setModel] = useState(
    initial && initial.provider === providerId ? initial.model : (provider?.defaultModel ?? ''),
  );
  const [step, setStep] = useState<Step>(replacing ? 3 : 1);
  const [error, setError] = useState<string | null>(null);
  const company = COMPANY[providerId];
  const modelName = provider?.models.find((m) => m.id === model)?.label ?? model;

  // The keyboard follows the open step: its heading takes focus as it opens, not on the first render.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useLayoutEffect(() => {
    if (!moved.current) return;
    headingRef.current?.focus();
  }, [step]);
  const go = (next: Step) => {
    moved.current = true;
    setStep(next);
  };

  const pickProvider = (next: AiProviderId) => {
    setProviderId(next);
    setModel(providers.find((p) => p.id === next)?.defaultModel ?? '');
    setError(null);
  };

  const save = async (key: string) => {
    setError(null);
    go(4);
    const result = await onSave({ provider: providerId, model, key });
    if (result.ok) go(5);
    else {
      setError(result.error);
      go(3);
    }
  };

  const steps: Step[] = replacing ? [3, 4, 5] : [1, 2, 3, 4, 5];
  const summary: Partial<Record<Step, string>> = {
    1: provider?.label ?? company,
    2: `From the ${PROVIDER_PAGES[providerId].consoleName}`,
    3: modelName,
    4: 'Accepted',
  };

  const body = (n: Step): ReactNode => {
    switch (n) {
      case 1:
        return (
          <div className="space-y-4">
            <RadioCards
              label="Company"
              value={providerId}
              onChange={pickProvider}
              options={providers.map((p) => ({
                value: p.id,
                label: p.label,
                mark: <AiMark mark={{ kind: 'key', provider: p.id }} />,
                description: (
                  <>
                    Keys start <code className="font-mono text-[13px]">{p.keyPrefix}</code>.{' '}
                    {modelList(p)}
                  </>
                ),
              }))}
            />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Not sure? Both work in every app. Pick the company you already have an account with.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                className={`${BUTTON.primary} w-full sm:w-auto`}
                onClick={() => go(2)}
              >
                Continue
              </button>
            </div>
          </div>
        );
      case 2: {
        const note = costNote(providerId);
        const pages = PROVIDER_PAGES[providerId];
        return (
          <div className="space-y-4">
            <ol className="space-y-2.5">
              {keySteps(providerId, provider?.keyPrefix ?? 'sk-').map((line, i) => (
                <li
                  key={line}
                  className="flex gap-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                >
                  <span
                    aria-hidden
                    className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <span className="text-optical-centre">{i + 1}</span>
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
            <Callout tone="info" title={note.title}>
              {note.body}
            </Callout>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href={pages.console}
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_AS_BUTTON}
              >
                Open the {pages.consoleName}
                <OpenGlyph />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <button type="button" className={BUTTON.primary} onClick={() => go(3)}>
                I Have My Key
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              <a
                href={AI_KEY_HELP[providerId].help}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-900 underline underline-offset-2 hover:decoration-2 dark:text-white"
              >
                How to get {providerId === 'anthropic' ? 'an Anthropic' : 'an OpenAI'} key
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              , step by step with pictures, in the help centre.
            </p>
          </div>
        );
      }
      case 3:
      case 4:
        return (
          <PasteStep
            providers={providers}
            providerId={providerId}
            pickCompany={replacing}
            onProvider={pickProvider}
            model={model}
            onModel={setModel}
            checking={n === 4}
            error={error}
            alone={alone}
            onSave={(key) => void save(key)}
            onCancel={onCancel}
          />
        );
      case 5:
        return (
          <div className="space-y-4" role="status">
            <Callout tone="good" title="The key works">
              {space} now uses {company} · {modelName}{' '}
              {alone ? 'in every app' : 'for everyone in it'}. No daily limits, and no AI credits
              spent.
            </Callout>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              We’ve emailed {alone ? 'you' : 'this space’s admins'} that a key was{' '}
              {replacing ? 'replaced' : 'added'}. If it wasn’t you, remove it here and revoke it in
              the {PROVIDER_PAGES[providerId].consoleName}.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                className={`${BUTTON.primary} w-full sm:w-auto`}
                onClick={onDone}
              >
                Done
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <ol aria-label={`Set up ${space}’s key`} className="space-y-2">
      {steps.map((n) => {
        const done = n < step;
        const open = n === step;
        return (
          <li
            key={n}
            aria-current={open ? 'step' : undefined}
            data-ai-step={n}
            className={`rounded-xl border ${
              open
                ? 'border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900'
                : 'border-transparent px-1 py-1.5'
            }`}
          >
            <div className="flex min-h-8 items-center gap-3">
              <StepDisc n={n} done={done} open={open} />
              <h3
                ref={open ? headingRef : undefined}
                tabIndex={open ? -1 : undefined}
                className={`min-w-0 flex-1 text-sm outline-none ${
                  open
                    ? 'font-semibold text-slate-900 dark:text-white'
                    : done
                      ? 'font-medium text-slate-900 dark:text-white'
                      : 'font-medium text-slate-500 dark:text-slate-400'
                }`}
              >
                Step {n}: {STEP_NAMES[n]}
                {done && summary[n] ? (
                  <span className="block font-normal text-slate-600 sm:ml-2 sm:inline dark:text-slate-400">
                    {summary[n]}
                  </span>
                ) : null}
              </h3>
              {done && n < 4 && step < 4 ? (
                <button
                  type="button"
                  className={LINK_BUTTON}
                  aria-label={`Change step ${n}: ${STEP_NAMES[n]}`}
                  onClick={() => go(n)}
                >
                  Change
                </button>
              ) : null}
            </div>
            {open ? <div className="mt-4">{body(n)}</div> : null}
          </li>
        );
      })}
    </ol>
  );
}

function StepDisc({ n, done, open }: { n: Step; done: boolean; open: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
        done
          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
          : open
            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
            : 'border border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
      }`}
    >
      {done ? <CheckGlyph /> : <span className="text-optical-centre">{n}</span>}
    </span>
  );
}

/** "Claude Fable 5.2, Claude Opus 5.5 and more." */
function modelList(p: AiProviderChoice): string {
  const names = p.models.slice(0, 2).map((m) => m.label);
  if (names.length === 0) return '';
  return p.models.length > 2 ? `${names.join(', ')} and more.` : `${names.join(' and ')}.`;
}

function PasteStep({
  providers,
  providerId,
  pickCompany,
  onProvider,
  model,
  onModel,
  checking,
  error,
  alone,
  onSave,
  onCancel,
}: {
  providers: readonly AiProviderChoice[];
  providerId: AiProviderId;
  // Replacing: the company is picked here, as step 1 is not shown.
  pickCompany: boolean;
  onProvider: (next: AiProviderId) => void;
  model: string;
  onModel: (model: string) => void;
  checking: boolean;
  error: string | null;
  alone: boolean;
  onSave: (key: string) => void;
  onCancel: (() => void) | null;
}) {
  const provider = providers.find((p) => p.id === providerId);
  const company = COMPANY[providerId];
  const [key, setKey] = useState('');
  const keyId = useId();
  const modelId = useId();
  const noteId = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const who = whoCanUse(providerId, alone);
  const mismatch = wrongCompany(providerId, key);
  const modelName = provider?.models.find((m) => m.id === model)?.label ?? model;
  const refusal = error ? refusalWords(error, providerId, modelName) : null;
  // Paste reads the clipboard straight into this field's state, where the browser lets it.
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;
  // A refusal clears the field (the key is typed again, never kept) and gives it the keyboard back.
  useEffect(() => {
    if (error) fieldRef.current?.focus();
  }, [error]);

  const submit = () => {
    if (checking || !key.trim() || mismatch) return;
    const sent = key;
    // Cleared in the same turn it is sent, whatever the answer.
    setKey('');
    onSave(sent);
  };

  return (
    <div className="space-y-4" role="group" aria-label={`${company} key`}>
      {pickCompany ? (
        <RadioCards
          label="Company"
          value={providerId}
          onChange={(next) => {
            setKey('');
            onProvider(next);
          }}
          options={providers.map((p) => ({
            value: p.id,
            label: p.label,
            mark: <AiMark mark={{ kind: 'key', provider: p.id }} />,
            description: (
              <>
                Keys start <code className="font-mono text-[13px]">{p.keyPrefix}</code>.
              </>
            ),
          }))}
        />
      ) : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={keyId} className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Your {company} key
        </label>
        <div className="flex gap-2">
          <input
            ref={fieldRef}
            id={keyId}
            // Write-only: masked text, never filled in, offered or saved by the browser, cleared once sent.
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore=""
            data-lpignore="true"
            aria-describedby={noteId}
            aria-invalid={refusal || mismatch ? true : undefined}
            disabled={checking}
            className={`${INPUT} min-w-0 flex-1 font-mono [-webkit-text-security:disc]`}
            placeholder={provider ? `${provider.keyPrefix}…` : ''}
            maxLength={512}
            value={key}
            onChange={(event) => setKey(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !isComposingKey(event)) submit();
            }}
          />
          {canPaste ? (
            <button
              type="button"
              className={`${BUTTON.secondary} shrink-0 gap-1.5`}
              disabled={checking}
              onClick={() => {
                void navigator.clipboard
                  .readText()
                  .then((text) => setKey(text.trim().slice(0, 512)))
                  // Refused by the browser: the field is still there to paste into.
                  .catch(() => fieldRef.current?.focus());
              }}
            >
              <PasteGlyph />
              Paste
            </button>
          ) : null}
        </div>
        {mismatch ? (
          <Callout
            tone="warn"
            role="alert"
            title={mismatch.title}
            data-ai-mismatch=""
            actions={
              providers.some((p) => p.id === mismatch.other) ? (
                // The pasted key stays in the field: it fits the company it is switched to.
                <button
                  type="button"
                  className={BUTTON.secondary}
                  onClick={() => onProvider(mismatch.other)}
                >
                  Switch to {COMPANY[mismatch.other]}
                </button>
              ) : null
            }
          >
            {mismatch.body}
          </Callout>
        ) : null}
        {refusal ? (
          <Callout tone="bad" role="alert" title={refusal.title} data-ai-refusal={error ?? ''}>
            {refusal.body}
          </Callout>
        ) : error ? (
          <Callout
            tone="bad"
            role="alert"
            title={accountErrorMessage(error)}
            data-ai-refusal={error}
          />
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={modelId} className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Model
        </label>
        <Select
          id={modelId}
          value={model}
          disabled={checking}
          className="w-full sm:w-auto sm:self-start"
          selectClassName="w-full sm:min-w-[15rem]"
          onChange={(event) => onModel(event.target.value)}
        >
          {(provider?.models ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </Select>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Most capable first. Change it any time.
        </p>
      </div>
      {checking ? (
        <div role="status" className="flex items-start gap-3" data-ai-checking="">
          <span
            aria-hidden
            className="mt-0.5 size-4 shrink-0 rounded-full border-2 border-slate-300 border-t-slate-900 motion-safe:animate-spin dark:border-slate-600 dark:border-t-white"
          />
          <p className="text-sm text-slate-700 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">Checking…</span>{' '}
            {company} is reading {modelName}’s details with your key. This costs nothing and takes a
            few seconds.
          </p>
        </div>
      ) : null}
      {/* Said in place, before anything is saved: who can use the key, people who join later included, and who pays. */}
      <Callout tone="info" title={who.title} data-ai-who-can-use="">
        {who.body}
      </Callout>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          type="button"
          variant="none"
          className={`${BUTTON.primary} w-full sm:w-auto`}
          busy={checking}
          disabled={!key.trim() || mismatch !== null}
          onClick={submit}
        >
          Check and Save
        </Button>
        {onCancel ? (
          <button
            type="button"
            className={`${BUTTON.secondary} w-full sm:w-auto`}
            disabled={checking}
            onClick={onCancel}
          >
            Cancel
          </button>
        ) : null}
      </div>
      <div id={noteId} className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
        <p>One free request to {company} proves the key before anything is saved.</p>
        <p>
          Encrypted when saved. After that only its last four characters show, to this space’s
          admins.
        </p>
      </div>
    </div>
  );
}
