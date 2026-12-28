'use client';

// The form's Settings (docs/specs/030-forms/forms.md "Responses Go To and Settings"), in three parts, each a Fine-Tune
// tile of Configure Form (FormConfigure, docs/specs/026-plan/configure.md): Taking Responses (Accepting Responses, the
// link's switch once published, then Close On and Response Limit side by side), Layout (the form's Width, Narrow or
// Wide) and Messages (the confirmation and closed messages).
import { useEffect, useId, useRef, useState } from 'react';
import {
  DEFAULT_CLOSED_MESSAGE,
  DEFAULT_CONFIRMATION,
  FORM_RESPONSE_LIMIT_MAX,
  MESSAGE_MAX,
} from '@liveplanner/forms';
import { instantValue, readInstant } from '@liveplanner/items';
import { TextInput, SwitchRow } from '@liveplanner/ui';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useSaveOnLeave } from '@liveworkspace/workbench/hooks/ui/useSaveOnLeave';
import { DateTimeInput } from '@/components/plan/DateTimeInput';
import { SettingsField } from '@/components/plan/settings-panel-parts';
import { patchForm } from '@liveplanner/forms';
import type { FormLinkState } from '@/hooks/forms/useFormLink';
import { DraftText } from './DraftText';
import { useFormBuilder } from './form-builder-context';
import { FormMonth } from '../FormMonth';

const BOX =
  'rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] text-slate-800 focus-within:border-brand-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

// A stored time as the date-and-time box takes it; '' (an empty box that can still be cleared) for one no date holds.
function momentOf(ms: number | undefined): string | undefined {
  if (ms === undefined) return undefined;
  return Number.isNaN(new Date(ms).getTime()) ? '' : instantValue(ms);
}

// Writes a change to the form's own settings, one undo step.
function useFormPatch() {
  const b = useFormBuilder();
  return {
    b,
    form: b.form,
    set: (patch: Parameters<typeof patchForm>[1]) =>
      b.actions.changeForm((f) => patchForm(f, patch)),
  };
}

/** Taking Responses: Accepting Responses (the link's switch), the month's meter, Close On and Response Limit. */
export function FormTakingResponses({ link }: { link: FormLinkState }) {
  const { b, form, set } = useFormPatch();
  const published = !!link.link?.link;
  const open = published && !!link.link?.link?.open;
  // A form with problems can't start taking responses again (forms.md "A live form is locked"); closing always works.
  const blocked = published && !open && !!b.problemCount;
  // The clock as the tab opened: whether Close On has passed, read once.
  const [now] = useState(() => Date.now());
  const past = form.closesAt !== undefined && form.closesAt <= now;
  const closeId = useId();
  return (
    <div className="flex flex-col gap-3 px-3 py-2">
      <div>
        <SwitchRow
          checked={open}
          onChange={(on) => void link.setOpen(on)}
          disabled={!published || blocked}
          className="py-1 text-[13px] font-medium"
        >
          Accepting Responses
        </SwitchRow>
        <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
          {blocked
            ? 'Fix this form’s problems first: Share Form lists them.'
            : published
              ? open
                ? 'Closing keeps the link. People who open it see your closed message.'
                : 'Taking responses again locks the form, so it can’t change under anyone.'
              : 'Publish the form from Share Form to start taking responses.'}
        </p>
      </div>
      {/* With Pro on: the month's responses against the owner's tier (forms.md "Tiers"). */}
      {published ? <FormMonth link={link.link} /> : null}
      <div className="grid grid-cols-[1fr_8.5rem] gap-2 [&>*]:min-w-0">
        <SettingsField label="Close On">
          {/* Saves only a whole time (date-fields.md "Typing and saving"): a year being typed never closes the form. */}
          <DateTimeInput
            id={closeId}
            label="Close On"
            value={momentOf(form.closesAt)}
            inputProps={{ className: 'min-w-0 flex-1' }}
            onCommit={(v) => set({ closesAt: readInstant(v)?.ms })}
          />
        </SettingsField>
        <SettingsField label="Response Limit">
          <ResponseLimit
            key={form.limit ?? 'none'}
            limit={form.limit}
            onSave={(limit) => set({ limit })}
          />
        </SettingsField>
      </div>
      {past ? (
        <p className="-mt-2 text-[12px] text-amber-700 dark:text-amber-300">
          That time has passed: the form is closed.
        </p>
      ) : null}
    </div>
  );
}

// The Response Limit's box: saved as it is left, and as it goes while still typed in (Escape closes the popover, and
// a field that goes never hears that it was left). Emptied is no limit; a number it cannot take gives way.
function ResponseLimit({
  limit,
  onSave,
}: {
  limit: number | undefined;
  onSave: (limit: number | undefined) => void;
}) {
  // What is typed and not saved yet; null for nothing.
  const typed = useRef<string | null>(null);
  // Whether what was typed is a limit; one it takes is saved.
  const save = (): boolean => {
    const raw = typed.current?.trim();
    typed.current = null;
    if (raw === undefined) return true;
    const n = Number(raw);
    const ok = raw === '' || (Number.isInteger(n) && n >= 1 && n <= FORM_RESPONSE_LIMIT_MAX);
    const next = raw === '' ? undefined : n;
    if (ok && next !== limit) onSave(next);
    return ok;
  };
  const saveRef = useLatest(save);
  useEffect(() => () => void saveRef.current(), [saveRef]);
  useSaveOnLeave(() => void save());
  return (
    <TextInput
      compact
      type="number"
      inputMode="numeric"
      className="w-full"
      min={1}
      max={FORM_RESPONSE_LIMIT_MAX}
      placeholder="No limit"
      defaultValue={limit ?? ''}
      onChange={(e) => {
        // A number box reads '' for what is no number ("12e"): that is not an emptied one.
        typed.current = e.target.validity.badInput ? 'none' : e.target.value;
      }}
      onBlur={(e) => {
        if (!save()) e.target.value = limit === undefined ? '' : String(limit);
      }}
    />
  );
}

/** Layout: the form's Width, Narrow or Wide. */
export function FormLayoutSettings() {
  const { form, set } = useFormPatch();
  return (
    <div className="px-3 py-2">
      <div role="radiogroup" aria-label="Width" className="grid grid-cols-2 gap-2">
        <WidthTile
          on={form.width !== 'wide'}
          name="Narrow"
          detail="Easy to read, best for most forms"
          column={0.5}
          onPick={() => set({ width: undefined })}
        />
        <WidthTile
          on={form.width === 'wide'}
          name="Wide"
          detail="Room for long choices and pictures"
          column={0.8}
          onPick={() => set({ width: 'wide' })}
        />
      </div>
    </div>
  );
}

/** Messages: the confirmation and closed messages. */
export function FormMessages() {
  const { form, set } = useFormPatch();
  return (
    <div className="flex flex-col gap-3 px-3 py-2">
      <SettingsField label="Confirmation Message">
        <div className={BOX}>
          <DraftText
            value={form.confirmation ?? ''}
            placeholder={DEFAULT_CONFIRMATION}
            maxLength={MESSAGE_MAX}
            multiline
            label="Confirmation message"
            onSave={(text) => set({ confirmation: text.trim() || undefined })}
          />
        </div>
      </SettingsField>
      <SettingsField label="Closed Message">
        <div className={BOX}>
          <DraftText
            value={form.closedMessage ?? ''}
            placeholder={DEFAULT_CLOSED_MESSAGE}
            maxLength={MESSAGE_MAX}
            multiline
            label="Closed message"
            onSave={(text) => set({ closedMessage: text.trim() || undefined })}
          />
        </div>
      </SettingsField>
    </div>
  );
}

// Narrow or Wide: a tile each, a little page whose column is as wide as the form's.
function WidthTile({
  on,
  name,
  detail,
  column,
  onPick,
}: {
  on: boolean;
  name: string;
  detail: string;
  // The column's share of the page drawn.
  column: number;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={`flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl border p-3 text-left transition ${
        on
          ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400'
          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-500 dark:hover:bg-slate-800'
      }`}
    >
      <span
        aria-hidden
        className="flex h-12 w-full justify-center rounded-md bg-slate-100 px-2 pt-2 dark:bg-slate-800"
      >
        <span
          className={`flex flex-col gap-1 rounded-t-sm bg-white px-1.5 pt-1.5 shadow-sm transition-[width] duration-200 motion-reduce:transition-none dark:bg-slate-900 ${on ? 'ring-1 ring-brand-400/60' : ''}`}
          style={{ width: `${column * 100}%` }}
        >
          <span
            className={`h-1 w-2/3 rounded-full ${on ? 'bg-brand-500' : 'bg-slate-300 dark:bg-slate-600'}`}
          />
          <span className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
          <span className="h-1 w-5/6 rounded-full bg-slate-200 dark:bg-slate-700" />
        </span>
      </span>
      <span>
        <span className="block text-[13px] font-semibold text-slate-900 dark:text-slate-50">
          {name}
        </span>
        <span className="block text-[12px] leading-snug text-slate-500 dark:text-slate-400">
          {detail}
        </span>
      </span>
    </button>
  );
}
