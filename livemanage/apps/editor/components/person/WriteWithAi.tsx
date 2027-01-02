'use client';

// The AI button in the corner of a long text field (livemanage/docs/specs/014-ai/ai-help.md "In a field"): one press writes the
// field from what is on its form and their records, and Undo puts back what was there.
import { DRAFT_SENT_MAX, type DraftField, type Drafts } from '@livemanage/people';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { HoverCard, Spinner } from '@liveworkspace/ui';
import { useUndoableAction } from '@liveworkspace/ui/undo';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { askPerson } from '@/lib/person/client';
import { track } from '@/lib/telemetry';
import { useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { SyncFirst } from './SyncFirst';
import { TOO_LONG } from './AiDraft';

export function WriteWithAi({
  field,
  name,
  text,
  about = [],
  period,
  off = false,
  onText,
  children,
}: {
  field: DraftField;
  /** What the field is called, for the button's name. */
  name: string;
  text: string;
  /** The rest of its form, a line each. Empty ones are left out. */
  about?: readonly (string | false | null | undefined)[];
  /** A review's: only records from inside it are read. */
  period?: { start: string; end: string };
  /** The field can only be read. */
  off?: boolean;
  onText: (text: string) => void;
  /** The field itself, with room for the button at its top right (`pr-12`). */
  children: ReactNode;
}) {
  const { person, as, today, offline, draft } = usePersonPage();
  const can = useCan();
  const on = useAiEnabled();
  const toast = useToast();
  const offerUndo = useUndoableAction();
  const key = useId();
  const [busy, setBusy] = useState(false);
  const [gate, setGate] = useState(false);
  const now = useRef(text);
  const live = useRef(true);
  useEffect(() => {
    now.current = text;
  });
  // Its field gone, there is nothing left to write in or to undo.
  const leave = useRef(() => toast.dismissAction(key));
  useEffect(() => {
    live.current = true;
    const gone = leave.current;
    return () => {
      live.current = false;
      gone();
    };
  }, []);
  if (off || !on || draft || !can('edit')) return children;
  const form = about.filter(Boolean).join('\n');
  const ready = !!period || !!text.trim() || !!form;
  const write = async () => {
    if (offline || !as.who.id) return setGate(true);
    // Cut short, what came back would stand in for words it never read.
    if (text.length > DRAFT_SENT_MAX) return toast.error(TOO_LONG);
    setBusy(true);
    track('Ai', 'Ran', 'Field');
    const answer = await askPerson<{ draft: Drafts['field'] }>(person.id, as, 'POST', 'drafts', {
      kind: 'field',
      field,
      today,
      notes: text,
      about: form.slice(0, DRAFT_SENT_MAX),
      ...period,
    }).catch(() => null);
    if (!live.current) return;
    setBusy(false);
    if (!answer?.ok)
      return toast.error(
        (answer?.body as { message?: string } | undefined)?.message ??
          'That didn’t work. Check your connection and try again.',
      );
    const was = now.current;
    void offerUndo({
      key,
      message: `${name} written with AI`,
      act: () => onText(answer.body.draft.text),
      undo: () => onText(was),
      undoLabel: `Undo writing ${name} with AI`,
    });
  };
  const label = busy
    ? 'Writing'
    : ready
      ? field === 'comment'
        ? 'Generate With AI. Sends this text.'
        : 'Generate With AI. Sends this form and their records.'
      : 'Write a title or a few words first';
  return (
    <div className="relative">
      {children}
      {/* A hover card, not a tooltip: what it sends is its description, not its name. */}
      <HoverCard title={`Generate ${name} With AI`} description={label} className="contents!">
        <button
          type="button"
          aria-label={`Generate ${name} With AI`}
          aria-busy={busy}
          aria-disabled={busy || !ready}
          onClick={() => {
            if (!busy && ready) void write();
          }}
          className="absolute top-2 right-2 flex size-8 cursor-pointer items-center justify-center rounded-lg bg-own-tint text-own-ink transition-colors after:absolute after:-inset-1.5 hover:brightness-95 focus-visible:outline-2 focus-visible:outline-own-ink aria-disabled:cursor-default aria-disabled:opacity-50"
        >
          {busy ? <Spinner /> : <Icon.Ai />}
        </button>
      </HoverCard>
      {gate ? <SyncFirst tool="Generate With AI" onClose={() => setGate(false)} /> : null}
    </div>
  );
}
