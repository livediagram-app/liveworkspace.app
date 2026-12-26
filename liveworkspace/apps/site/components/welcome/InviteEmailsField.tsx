'use client';

// Invite by Email on the Team step (liveworkspace/docs/specs/003-accounts/onboarding.md "Team"): one address at a time.
// Enter (or Add) takes the typed address out of the field into the list; a pasted list is taken whole. The list sits
// behind a button at the field's right end, its badge the count, and opens below the field as a panel (inline, so it
// is never clipped and reads the same on a phone), each address with its own remove.
import { useId, useState } from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import { looksLikeEmail, splitEmails } from './flow-model';
import { MailIcon, PlusIcon, UsersIcon, XIcon } from './icons';
import { FAINT, FIELD_BOX, FieldLabel, INK, MUTED } from './ui';

export const INVITE_MAX = 20;

export type TakenEmails = {
  /** The list with the typed addresses added (lower case, no repeats, at most `max`). */
  emails: string[];
  /** What is left to type again: the addresses that don't look right, or didn't fit. */
  rest: string;
  /** The first address that doesn't look like one. */
  bad: string | null;
  /** Some didn't fit: the list is full. */
  full: boolean;
};

/** Adds the typed text's addresses to the list. */
export function takeEmails(text: string, emails: readonly string[], max = INVITE_MAX): TakenEmails {
  const next = [...emails];
  const left: string[] = [];
  let bad: string | null = null;
  let full = false;
  for (const email of splitEmails(text, Number.MAX_SAFE_INTEGER)) {
    if (!looksLikeEmail(email)) {
      bad ??= email;
      left.push(email);
    } else if (next.includes(email)) {
      continue;
    } else if (next.length >= max) {
      full = true;
      left.push(email);
    } else next.push(email);
  }
  return { emails: next, rest: left.join(' '), bad, full };
}

/** The words for a take that left something behind, else null. */
export function takeProblem(taken: TakenEmails, max = INVITE_MAX): string | null {
  if (taken.bad) return `“${taken.bad}” doesn’t look like an email address.`;
  if (taken.full) return `Up to ${max} at a time. Invite more from the team later.`;
  return null;
}

const AVATAR_TINTS = [
  'bg-emerald-600',
  'bg-sky-600',
  'bg-amber-600',
  'bg-violet-600',
  'bg-rose-600',
  'bg-teal-600',
];

function tintFor(email: string): string {
  let h = 0;
  for (const ch of email) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_TINTS[Math.abs(h) % AVATAR_TINTS.length]!;
}

export function InviteEmailsField({
  emails,
  onEmails,
  draft,
  onDraft,
  problem,
  onProblem,
}: {
  emails: readonly string[];
  onEmails: (emails: string[]) => void;
  draft: string;
  onDraft: (draft: string) => void;
  problem: string | null;
  onProblem: (problem: string | null) => void;
}) {
  const id = useId();
  const [openAsked, setOpen] = useState(false);
  const [said, setSaid] = useState('');
  const count = emails.length;
  // Shut once the last address goes: derived, so no effect has to close it.
  const open = openAsked && count > 0;

  const take = (text: string) => {
    if (!text.trim()) return;
    const taken = takeEmails(text, emails);
    const added = taken.emails.length - emails.length;
    if (added) {
      onEmails(taken.emails);
      setSaid(
        `${added === 1 ? taken.emails[taken.emails.length - 1] : `${added} addresses`} added, ${taken.emails.length} to invite.`,
      );
    }
    onDraft(taken.rest);
    onProblem(takeProblem(taken));
  };
  const remove = (email: string) => {
    onEmails(emails.filter((e) => e !== email));
    setSaid(`${email} removed.`);
  };

  return (
    <div className="flex min-w-0 flex-col gap-[7px]">
      <FieldLabel htmlFor={id}>Invite by Email</FieldLabel>
      <div
        className={`${FIELD_BOX} pr-1.5 ${problem ? 'ring-2 ring-red-600 dark:ring-red-300' : ''}`}
      >
        <span className={`flex shrink-0 ${FAINT}`}>
          <MailIcon size={16} />
        </span>
        <input
          id={id}
          // A plain text field, named for invitees and marked for the common password managers, so none offers
          // the person's own address or a saved login here (it still brings up the email keyboard).
          type="text"
          name="invitee-address"
          inputMode="email"
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
          data-form-type="other"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          value={draft}
          placeholder={count ? 'Add another email' : 'name@example.com'}
          aria-invalid={problem ? true : undefined}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            const value = e.target.value;
            onProblem(null);
            // A pasted list (or a typed comma) is taken at once; one address waits for Enter.
            if (/[\s,;]/.test(value.trim())) take(value);
            else onDraft(value);
          }}
          onKeyDown={(e) => {
            // An input method's Enter picks a word; it adds no address.
            if (isComposingKey(e)) return;
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              take(draft);
            }
          }}
          onBlur={() => {
            if (looksLikeEmail(draft.trim().toLowerCase())) take(draft);
          }}
          className={`h-full min-w-0 flex-1 scroll-mb-40 bg-transparent text-base font-medium outline-none placeholder:text-slate-500 sm:text-[15px] dark:placeholder:text-slate-400 ${INK}`}
        />
        {draft.trim() ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => take(draft)}
            className="wl-pop flex h-9 shrink-0 items-center gap-1 rounded-[10px] bg-slate-900 px-2.5 text-[13px] font-semibold text-white transition-transform duration-micro active:scale-95 dark:bg-white dark:text-slate-950"
          >
            <PlusIcon size={14} strokeWidth={2.4} />
            Add
          </button>
        ) : null}
        {count ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-label={`${count} to invite. ${open ? 'Hide' : 'Show'} them`}
            onClick={() => setOpen((o) => !o)}
            className={`wl-pop relative flex size-9 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-micro hover:bg-slate-900/[0.06] dark:hover:bg-white/10 ${open ? 'bg-slate-900/[0.06] dark:bg-white/10' : ''} ${INK}`}
          >
            <UsersIcon size={18} />
            <span
              key={count}
              aria-hidden
              className="wl-pop absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[11px] font-bold tabular-nums leading-none text-white ring-2 ring-white dark:ring-[#151a24]"
            >
              <span className="text-optical-centre">{count}</span>
            </span>
          </button>
        ) : null}
      </div>
      <span
        id={`${id}-hint`}
        className={`text-[13px] leading-[18px] ${problem ? 'font-medium text-red-700 dark:text-red-300' : FAINT}`}
      >
        {problem ??
          (count
            ? `${count} of ${INVITE_MAX} added. Press the people button to see them.`
            : `Press Enter or Add after each address. Up to ${INVITE_MAX}.`)}
      </span>
      <span role="status" className="sr-only">
        {said}
      </span>
      <div
        id={`${id}-list`}
        className={`grid transition-[grid-template-rows,opacity] duration-short ease-out ${open && count ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="mt-1 rounded-[14px] bg-white ring-1 ring-slate-900/10 dark:bg-white/[0.04] dark:ring-white/10">
            <div className="flex items-center justify-between gap-3 px-3.5 pb-1 pt-2.5">
              <span className={`text-[13px] font-semibold ${MUTED}`}>{count} to Invite</span>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => {
                  onEmails([]);
                  setSaid('Everyone removed.');
                }}
                className={`h-11 rounded-lg px-1 text-[13px] font-semibold underline decoration-slate-400 underline-offset-4 hover:decoration-current sm:h-7 ${INK}`}
              >
                Remove All
              </button>
            </div>
            <ul className="flex max-h-60 flex-col overflow-y-auto px-1.5 pb-1.5">
              {emails.map((email) => (
                <li
                  key={email}
                  className="wl-pop flex items-center gap-3 rounded-[10px] px-2 py-1.5 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]"
                >
                  <span
                    aria-hidden
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold uppercase text-white ${tintFor(email)}`}
                  >
                    <span className="text-optical-centre">{email[0]}</span>
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-sm font-medium ${INK}`}>
                    {email}
                  </span>
                  <button
                    type="button"
                    tabIndex={open ? 0 : -1}
                    aria-label={`Remove ${email}`}
                    onClick={() => remove(email)}
                    className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-micro hover:bg-red-600/10 hover:text-red-700 sm:size-8 dark:hover:bg-red-400/15 dark:hover:text-red-300 ${FAINT}`}
                  >
                    <XIcon size={16} strokeWidth={2.2} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
