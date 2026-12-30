'use client';

// The free address's field (docs/specs/040-publishing/hosting.md "Addresses"): the name typed after
// `livesites.app/live/`, tidied as typed, checked against the registry a moment after typing stops, and its verdict said under it.
import { useEffect, useId, useState } from 'react';
import { freeAddressLabel } from '@livesites/api-schema/publish';
import { checkAddress, type NameCheck } from './publish-client';
import { getPublishState } from './publish-store';
import { finishName, tidyName } from './publish-words';

/** How long after the last keystroke a name is checked. */
const CHECK_AFTER_MS = 350;

export type AddressVerdict = 'checking' | 'ok' | 'refused' | 'unknown';

export type AddressCheck = { verdict: AddressVerdict; message: string };

/** A name's verdict: the site's own name needs no check; any other is asked about once, a moment after typing stops.
 *  Each answer is kept by name, so the verdict is read from what is known, never set in step with the typing. */
export function useAddressCheck(value: string, current: string | null): AddressCheck {
  const [answers, setAnswers] = useState<ReadonlyMap<string, NameCheck | 'unknown'>>(
    () => new Map(),
  );
  const needsCheck = !!value && value !== current && !answers.has(value);
  useEffect(() => {
    if (!needsCheck) return;
    const { who, siteId } = getPublishState();
    if (!who || !siteId) return;
    let live = true;
    const timer = window.setTimeout(() => {
      void checkAddress(who, siteId, value)
        .then(
          (answer): NameCheck | 'unknown' => answer,
          (): NameCheck | 'unknown' => 'unknown',
        )
        .then((answer) => {
          if (live) setAnswers((m) => new Map(m).set(value, answer));
        });
    }, CHECK_AFTER_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [needsCheck, value]);
  if (!value) return { verdict: 'refused', message: '' };
  if (value === current) return { verdict: 'ok', message: '' };
  const answer = answers.get(value);
  if (!answer) return { verdict: 'checking', message: 'Checking' };
  if (answer === 'unknown') return { verdict: 'unknown', message: '' };
  return answer.ok
    ? { verdict: 'ok', message: 'Available' }
    : { verdict: 'refused', message: answer.message ?? 'That address can’t be used.' };
}

export function AddressField({
  value,
  onChange,
  base,
  check,
  hint,
  autoFocus = false,
}: {
  value: string;
  onChange: (name: string) => void;
  /** What the name is typed after, a free address's URL without its name (`https://www.livesites.app/live/`). */
  base: string;
  check: AddressCheck;
  /** Said after the verdict while the name may be used: what happens at this address. */
  hint?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const refused = check.verdict === 'refused' && !!value;
  return (
    <div className="flex flex-col gap-2">
      {/* The section's heading says what this is, and the prefix inside the field shows it: no second label over it. */}
      <label htmlFor={id} className="sr-only">
        Address
      </label>
      <div
        className={`flex h-10 items-center overflow-hidden rounded-lg border bg-white text-sm focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand-600 dark:bg-slate-900 ${
          refused ? 'border-red-400 dark:border-red-500' : 'border-slate-300 dark:border-slate-600'
        }`}
      >
        <span className="shrink-0 pl-3 text-slate-500 dark:text-slate-400">{`${freeAddressLabel(base)}/`}</span>
        <input
          id={id}
          value={value}
          autoFocus={autoFocus}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          inputMode="url"
          aria-invalid={refused ? true : undefined}
          aria-describedby={`${id}-verdict`}
          onChange={(e) => onChange(tidyName(e.target.value))}
          onBlur={() => {
            if (finishName(value) !== value) onChange(finishName(value));
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-0.5 pr-3 font-medium text-slate-900 outline-none dark:text-slate-100"
        />
      </div>
      <p
        id={`${id}-verdict`}
        aria-live="polite"
        className="min-h-5 text-xs leading-5 text-slate-500 dark:text-slate-400"
      >
        {check.message ? (
          <span
            className={
              refused
                ? 'text-red-700 dark:text-red-300'
                : check.verdict === 'ok'
                  ? 'font-medium text-emerald-700 dark:text-emerald-300'
                  : undefined
            }
          >
            {check.message}
          </span>
        ) : null}
        {hint && !refused ? (
          <span>
            {check.message ? ' · ' : ''}
            {hint}
          </span>
        ) : null}
      </p>
    </div>
  );
}
