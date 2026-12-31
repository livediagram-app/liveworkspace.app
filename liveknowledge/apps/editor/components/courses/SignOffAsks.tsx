'use client';

// A Sign-off as its signer sees it on the step (docs/specs/030-knowledgebase/courses.md "Sign-off"): who is waiting
// for them, oldest first, each with Signed Off and Decline. Decline opens a note in place, under that person's row,
// never a popover: what still needs doing, optional, then Decline or Cancel. Each ask is named by `ask`, never by an
// account id.
import { useId, useState } from 'react';
import { SIGN_OFF_NOTE_MAX, type SignOffAsk } from '@liveknowledge/api-schema';
import { Button, IDENTITY_FILL, identityVars, lucideGlyph } from '@liveknowledge/ui';
import { isComposingKey } from '@liveworkspace/ui';
import { lucideCheck, lucideX } from '@liveworkspace/icons/lucide';
import { initialsOf } from '@/lib/identity';
import { agoText } from '@/lib/knowledge-ask/writing-words';
import { Spinner } from '@liveworkspace/document-editor/components/palette/template-picker-icons';

const SignIcon = lucideGlyph(lucideCheck, 14);

// "Asked 25 min ago": an ask is answered within the hour, so its first hour counts in minutes (agoText says "just now").
function askedAgo(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return agoText(at, now);
}
const DeclineIcon = lucideGlyph(lucideX, 14);

export type SignOffAnswer = { ask: string; mark: 'right' | 'wrong'; note?: string };

export function SignOffAsks({
  asks,
  what,
  busy,
  onAnswer,
  now,
}: {
  asks: readonly SignOffAsk[];
  /** What the signer confirms, as the Editor wrote it. */
  what: string;
  /** The ask being answered now, if any. */
  busy: string | null;
  onAnswer: (answer: SignOffAnswer) => void;
  now?: number;
}) {
  // "Asked 2 hours ago" reckoned from when the step was opened; a test pins it.
  const [opened] = useState(() => Date.now());
  const at = now ?? opened;
  const [declining, setDeclining] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const headingId = useId();
  const noteId = useId();

  return (
    <div data-sign-off-asks="" className="flex flex-col gap-3">
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-[14px] leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
        <strong className="font-semibold">You confirm:</strong> {what}
      </p>
      <section aria-labelledby={headingId} className="flex flex-col gap-2">
        <h4
          id={headingId}
          className="flex items-baseline gap-2 text-[13px] font-semibold text-slate-900 dark:text-slate-50"
        >
          Waiting for You
          <span className="text-[12.5px] font-normal tabular-nums text-slate-500 dark:text-slate-400">
            {asks.length === 0
              ? 'nobody yet'
              : asks.length === 1
                ? '1 person'
                : `${asks.length} people`}
          </span>
        </h4>
        {asks.length === 0 ? (
          <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            When someone asks you to sign this off, they are listed here and in your Inbox.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {asks.map((a) => {
              const open = declining === a.ask;
              const working = busy === a.ask;
              return (
                <li
                  key={a.ask}
                  data-sign-off-ask=""
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="flex min-w-0 flex-1 basis-40 items-center gap-2.5">
                      <span
                        aria-hidden
                        style={a.color ? identityVars(a.color) : undefined}
                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${a.color ? IDENTITY_FILL : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200'}`}
                      >
                        <span className="text-optical-centre">{initialsOf(a.name)}</span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium text-slate-900 dark:text-slate-50">
                          {a.name}
                        </span>
                        <span className="block text-[12px] text-slate-500 dark:text-slate-400">
                          Asked {askedAgo(a.at, at)}
                        </span>
                      </span>
                    </span>
                    {!open ? (
                      <span className="ml-auto flex shrink-0 gap-2">
                        <Button
                          variant="secondary"
                          size="xs"
                          disabled={busy !== null}
                          aria-label={`Decline ${a.name}’s sign-off`}
                          onClick={() => {
                            setNote('');
                            setDeclining(a.ask);
                          }}
                        >
                          <DeclineIcon />
                          <span>Decline</span>
                        </Button>
                        <Button
                          variant="primary"
                          size="xs"
                          busy={working}
                          disabled={busy !== null}
                          aria-label={`Sign off for ${a.name}`}
                          onClick={() => onAnswer({ ask: a.ask, mark: 'right' })}
                        >
                          {working ? <Spinner /> : <SignIcon />}
                          <span>Signed Off</span>
                        </Button>
                      </span>
                    ) : null}
                  </div>
                  {open ? (
                    <form
                      className="mt-2.5 flex flex-col gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const said = note.trim();
                        onAnswer({ ask: a.ask, mark: 'wrong', ...(said ? { note: said } : {}) });
                        setDeclining(null);
                      }}
                    >
                      <label
                        htmlFor={noteId}
                        className="text-[12.5px] font-medium text-slate-700 dark:text-slate-200"
                      >
                        What still needs doing?{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          Optional. {a.name} reads it.
                        </span>
                      </label>
                      <textarea
                        id={noteId}
                        autoFocus
                        rows={2}
                        maxLength={SIGN_OFF_NOTE_MAX}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        onKeyDown={(e) => {
                          if (isComposingKey(e)) return;
                          if (e.key === 'Escape') setDeclining(null);
                        }}
                        placeholder="The VPN still needs setting up"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-900 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
                      />
                      <span className="flex justify-end gap-2">
                        <Button variant="secondary" size="xs" onClick={() => setDeclining(null)}>
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="xs" disabled={busy !== null}>
                          <DeclineIcon />
                          <span>Decline</span>
                        </Button>
                      </span>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
