'use client';

// Asking AI for a draft (docs/specs/014-ai/ai-help.md): one button, what would be sent, then the draft to check. Nothing is
// sent before Ask is pressed and nothing is kept until the draft is taken.
import { DRAFT_SENT_MAX, type DraftKind, type Drafts } from '@livemanage/people';
import type { AiKeyFailure } from '@liveworkspace/ai/key-failure';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { Spinner } from '@liveworkspace/ui';
import { WorkbenchAiSource } from '@liveworkspace/workbench/components/ai/WorkbenchAiSource';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { askPerson } from '@/lib/person/client';
import { track } from '@/lib/telemetry';
import { REVIEW_PARTS } from '@/lib/person/review';
import { Press, Quiet } from './bits';
import { useCan, usePersonPage } from './context';
import { Wrong } from './Form';
import * as Icon from './icons';
import { SyncFirst } from './SyncFirst';

const EVENTS = {
  prepare: 'Prepare',
  notes: 'Notes',
  review: 'Review',
  journey: 'Journey',
} as const;

export const TOO_LONG = 'That is too long for AI to read at once. Keep it under 12,000 characters.';

/** Whether AI can be asked about this person: an account's file, by someone who may change it, with AI on. */
function useMayAskAi(): boolean {
  const { offline, as } = usePersonPage();
  const can = useCan();
  const on = useAiEnabled();
  return on && !offline && as.who.id !== '' && can('edit');
}

/** Whether all that stands in the way is an account: AI needs the file to be in one, so its button says so. */
function useAiNeedsSync(): boolean {
  const { offline, as } = usePersonPage();
  const can = useCan();
  return useAiEnabled() && (offline || as.who.id === '') && can('edit');
}

/** The draft, drawn by whoever asked for it. */
const Taken = <D,>({
  draft,
  draw,
  close,
}: {
  draft: D;
  draw: (draft: D, close: () => void) => ReactNode;
  close: () => void;
}) => draw(draft, close);

export function AiDraft<K extends Exclude<DraftKind, 'field'>>({
  kind,
  label,
  sends,
  ask = {},
  stay = false,
  ready = true,
  stop,
  onDraft,
  children,
}: {
  kind: K;
  label: string;
  /** What leaves the file, in words. */
  sends: string;
  ask?: { notes?: string; about?: string; start?: string; end?: string };
  /** Open from the start, where it is all a tab holds. */
  stay?: boolean;
  /** Whether there is enough to ask about. */
  ready?: boolean;
  /** Says what is missing on its own field, and whether anything was. */
  stop?: () => boolean;
  /** Given the draft instead of showing it here. */
  onDraft?: (draft: Drafts[K]) => void;
  /** The draft, and what puts it away. */
  children: (draft: Drafts[K], close: () => void) => ReactNode;
}) {
  const { person, as, today } = usePersonPage();
  const may = useMayAskAi();
  const needsSync = useAiNeedsSync();
  const [gate, setGate] = useState(false);
  const [at, setAt] = useState<'closed' | 'open' | 'busy' | { draft: Drafts[K] }>(
    stay ? 'open' : 'closed',
  );
  const [said, setSaid] = useState<string | null>(null);
  const [failure, setFailure] = useState<AiKeyFailure | null>(null);
  // Cancel, or leaving, drops an answer still on its way.
  const turn = useRef(0);
  useEffect(
    () => () => {
      turn.current += 1;
    },
    [],
  );
  const close = useCallback(() => {
    turn.current += 1;
    setSaid(null);
    setFailure(null);
    setAt(stay ? 'open' : 'closed');
  }, [stay]);
  if (!may)
    return needsSync ? (
      <>
        <Press look={stay ? 'own' : 'text'} className="self-start" onClick={() => setGate(true)}>
          <Icon.Ai />
          {label}
        </Press>
        {gate ? <SyncFirst tool={label} onClose={() => setGate(false)} /> : null}
      </>
    ) : null;
  const send = async () => {
    if (stop?.()) return;
    const mine = ++turn.current;
    setAt('busy');
    setSaid(null);
    setFailure(null);
    track('Ai', 'Ran', EVENTS[kind]);
    const answer = await askPerson<{ draft: Drafts[K] }>(person.id, as, 'POST', 'drafts', {
      kind,
      today,
      ...ask,
    }).catch(() => null);
    if (mine !== turn.current) return;
    if (answer?.ok) {
      if (!onDraft) return setAt({ draft: answer.body.draft });
      setAt('open');
      return onDraft(answer.body.draft);
    }
    setAt('open');
    const { message, aiKey } = (answer?.body ?? {}) as { message?: string; aiKey?: AiKeyFailure };
    setFailure(aiKey ?? null);
    setSaid(message ?? 'That didn’t work. Check your connection and try again.');
  };
  if (at === 'closed')
    return (
      <Press look="text" className="self-start" onClick={() => setAt('open')}>
        <Icon.Ai />
        {label}
      </Press>
    );
  return (
    <section
      aria-label={label}
      aria-busy={at === 'busy'}
      className="flex flex-col gap-3 rounded-2xl border border-own-edge bg-inner p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon.Ai className="text-own-ink" />
        {label}
      </h3>
      {typeof at === 'object' ? (
        <Taken draft={at.draft} draw={children} close={close} />
      ) : (
        <>
          <Quiet>{sends}</Quiet>
          <WorkbenchAiSource failure={failure} />
          {said && !failure ? <Wrong>{said}</Wrong> : null}
          <div className="flex gap-2.5">
            <Press look="own" disabled={at === 'busy' || !ready} onClick={() => void send()}>
              {at === 'busy' ? <Spinner /> : null}
              {at === 'busy' ? 'Writing' : 'Ask AI'}
            </Press>
            {stay && at === 'open' ? null : (
              <Press look="plain" onClick={close}>
                Cancel
              </Press>
            )}
          </div>
        </>
      )}
    </section>
  );
}

const Foot = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2.5">{children}</div>
);

/** What to bring up, each of which can wait on the person as a reminder. */
export function PrepareWithAi() {
  const { person, change } = usePersonPage();
  const [kept, setKept] = useState<readonly string[]>([]);
  if (person.records.length === 0) return null;
  return (
    <AiDraft
      kind="prepare"
      label="Prepare With AI"
      sends="Sends their latest 20 records and open reminders to the AI below. Their name and email are not added."
    >
      {({ points }, close) => (
        <>
          <ul className="flex flex-col gap-2.5">
            {points.map((text) => (
              <li key={text} className="flex items-start gap-3 text-sm leading-snug text-ink">
                <span className="min-w-0 flex-1 pt-2.5 wrap-anywhere">{text}</span>
                <Press
                  look="plain"
                  disabled={kept.includes(text)}
                  onClick={() => {
                    setKept((now) => [...now, text]);
                    void change('POST', 'reminders', { text, doneOn: null, after: null }).then(
                      (ok) => ok || setKept((now) => now.filter((t) => t !== text)),
                    );
                  }}
                >
                  {kept.includes(text) ? 'Added' : 'Add Reminder'}
                </Press>
              </li>
            ))}
          </ul>
          <Foot>
            <Press look="plain" onClick={close}>
              Done
            </Press>
          </Foot>
        </>
      )}
    </AiDraft>
  );
}

/** Rough notes tidied. `onTake` is given the whole draft; `actionsOnly` shows and takes its actions alone. */
export function TidyWithAi({
  notes,
  actionsOnly = false,
  onTake,
}: {
  notes: string;
  actionsOnly?: boolean;
  onTake: (draft: Drafts['notes']) => void;
}) {
  if (notes.trim().length < 20) return null;
  const long = notes.length > DRAFT_SENT_MAX;
  return (
    <AiDraft
      kind="notes"
      label={actionsOnly ? 'Find Actions With AI' : 'Tidy Notes With AI'}
      sends={long ? TOO_LONG : 'Sends these notes, and nothing else in the file, to the AI below.'}
      ready={!long}
      ask={{ notes }}
    >
      {(draft, close) => {
        const empty = actionsOnly && draft.actions.length === 0;
        return (
          <>
            {actionsOnly ? null : (
              <div className="flex flex-col gap-2.5 text-sm text-ink">
                <p className="font-semibold wrap-anywhere">{draft.headline}</p>
                {draft.parts.map((part, i) => (
                  <div key={i}>
                    <h4 className="font-semibold wrap-anywhere">{part.heading}</h4>
                    <p className="wrap-anywhere whitespace-pre-line text-body">{part.text}</p>
                  </div>
                ))}
                {draft.themes.length ? <Quiet>{`Themes: ${draft.themes.join(', ')}`}</Quiet> : null}
              </div>
            )}
            {draft.actions.length ? (
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink">
                {draft.actions.map((action, i) => (
                  <li key={i} className="wrap-anywhere">
                    {action.text}
                  </li>
                ))}
              </ul>
            ) : actionsOnly ? (
              <Quiet>No one said they would do anything in these notes.</Quiet>
            ) : null}
            <Foot>
              {empty ? null : (
                <Press
                  look="own"
                  onClick={() => {
                    onTake(draft);
                    close();
                  }}
                >
                  {actionsOnly ? 'Add These' : 'Use This'}
                </Press>
              )}
              <Press look="plain" onClick={close}>
                {empty ? 'Close' : 'Discard'}
              </Press>
            </Foot>
          </>
        );
      }}
    </AiDraft>
  );
}

/** A first draft of whichever parts are still empty. It never replaces a word, and never rates. */
export function ReviewWithAi({
  content,
  onTake,
}: {
  content: Drafts['review'] & { start: string; end: string };
  onTake: (draft: Partial<Drafts['review']>) => void;
}) {
  const empty = REVIEW_PARTS.filter(([key]) => !content[key].trim());
  if (empty.length === 0) return null;
  return (
    <AiDraft
      kind="review"
      label="Draft With AI"
      sends="Sends the records from this period to the AI below. Their name and email are not added. It fills only the parts you have left empty, and never suggests a rating."
      ask={{ start: content.start, end: content.end }}
    >
      {(draft, close) => {
        const written = empty.filter(([key]) => draft[key]);
        return (
          <>
            {written.length ? (
              <div className="flex flex-col gap-2.5 text-sm">
                {written.map(([key, title]) => (
                  <div key={key}>
                    <h4 className="font-semibold text-ink">{title}</h4>
                    <p className="wrap-anywhere whitespace-pre-line text-body">{draft[key]}</p>
                  </div>
                ))}
              </div>
            ) : (
              <Quiet>The records say nothing for the parts that are empty.</Quiet>
            )}
            <Foot>
              {written.length ? (
                <Press
                  look="own"
                  onClick={() => {
                    onTake(Object.fromEntries(written.map(([key]) => [key, draft[key]])));
                    close();
                  }}
                >
                  Use This
                </Press>
              ) : null}
              <Press look="plain" onClick={close}>
                {written.length ? 'Discard' : 'Close'}
              </Press>
            </Foot>
          </>
        );
      }}
    </AiDraft>
  );
}
