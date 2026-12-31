'use client';

// Send to Slide Deck and Send to Infographic's step (liveworkspace/docs/specs/004-index/send-to.md "The step",
// "Progress, cancel and the link"): what is sent, the new document's name and what drafting it costs, then Make Deck.
// The index makes an empty document of the person's own (`POST /document-sends/documents`); it opens in a new browser
// tab carrying the outline in its address fragment, where Describe a Document drafts it with its own progress and
// Cancel. A Cancel here before the index answers puts a document made meanwhile in the Trash. The step ends on a link
// to the document, for a browser that held the tab back. Add as a connected tab ("Add as a connected tab", Work Tracker
// 1677) links the source and the new document through the index once it exists, before its tab is pointed at it.
import { useEffect, useId, useRef, useState } from 'react';
import type { AppName } from '@liveworkspace/sites';
import {
  DOCUMENT_SEND_NAME_MAX,
  DOCUMENT_SEND_NOUNS,
  documentSendFragment,
  documentSendName,
  IndexError,
  maybeMade,
  newAttempt,
  type DocumentSendKind,
} from '@liveworkspace/index-client';
import { AI_CREDIT_COSTS, usesAiCredits } from '@liveworkspace/subscription';
import { proOn } from '@liveworkspace/subscription-ui/flag';
import { Button, DialogFooter, SparkleIcon, TextInput } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { OWN_MY_WORK } from '@liveworkspace/settings-ui/ai-source';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { sendToHeroArt } from '@liveworkspace/ui/dialog-hero-art/send-to';
import { workbench } from '../../bindings';
import { useToast } from '../../hooks/ui/useToast';
import type { indexClient } from '../../lib/index-client';
import { WorkbenchAiSource } from '../ai/WorkbenchAiSource';
import { Dialog } from '../dialogs/Dialog';
import { LinkTabsOption } from '../link-tabs/LinkTabsOption';
import { useLinkTabs } from '../link-tabs/useLinkTabs';
import { intoView } from '../../lib/into-view';
import type { SelectionOutline } from './selection-outline';

export type DocumentClient = Pick<
  typeof indexClient,
  'newDocumentForSend' | 'deleteItem' | 'linkedTabs' | 'linkTabs'
> &
  Partial<Pick<typeof indexClient, 'linkedTabsSource'>>;

type Phase = { at: 'idle' } | { at: 'making' } | { at: 'made'; link: string; name: string };

const LABEL = 'text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400';

// Describe a Document's Auto (describe-a-document.md "Describe"): a page a main point of pasted words, within 2 to 20,
// else its default of 6 slides or 3 infographic pages.
const PAGES_MIN = 2;
const PAGES_MAX = 20;
const AUTO_PAGES: Record<DocumentSendKind, number> = { slides: 6, infographic: 3 };

/** About how many AI steps drafting takes: the outline, then one a page. */
export const draftSteps = (kind: DocumentSendKind, points: number): number =>
  1 + (points >= PAGES_MIN ? Math.min(PAGES_MAX, points) : AUTO_PAGES[kind]);

/** What drafting costs, in the source line's words. */
export const draftCost = (steps: number): string =>
  proOn()
    ? `${usesAiCredits(AI_CREDIT_COSTS.pageDraft * steps).replace(/^Uses /, 'Uses about ')}.`
    : `Uses about ${steps} of your built-in AI questions for today.`;

function refusal(err: unknown): string {
  if (err instanceof IndexError) {
    if (err.code === 'rate_limited') return 'That is a lot at once. Try again in a minute.';
    if (err.code === 'sign_in_required') return 'Sign in to send these to another app.';
    if (err.status === 404) return "You can't send from here any more. Reload and try again.";
  }
  return "livedocuments couldn't be reached. Try again in a moment.";
}

// A tab opened in the press itself, so no popup blocker stops it; pointed at the document once it exists. Its opener
// is cut, so the document's page holds no handle on this one.
function openPendingTab(): Window | null {
  try {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    return tab;
  } catch {
    return null;
  }
}

export function SendToDocumentStep({
  kind,
  app,
  outline,
  source,
  onBack,
  onClose,
  client,
}: {
  kind: DocumentSendKind;
  // The editor's app, the source's logo on the connected tab's row.
  app: AppName;
  outline: SelectionOutline;
  source: { itemId: string; title: string };
  onBack: () => void;
  onClose: () => void;
  client: DocumentClient;
}) {
  const toast = useToast();
  const titleId = useId();
  const nameId = useId();
  const costId = useId();
  const noun = DOCUMENT_SEND_NOUNS[kind];
  const [name, setName] = useState(() => documentSendName(source.title, kind));
  const [phase, setPhase] = useState<Phase>({ at: 'idle' });
  const [error, setError] = useState<string | null>(null);
  // The make under way: a Cancel marks it, and its answer then goes to the Trash rather than opening.
  const making = useRef<{ cancelled: boolean; tab: Window | null } | null>(null);
  // One document however often making it is tried again (attempt.ts); a cancelled one is never picked up again.
  const [attempt] = useState(newAttempt);
  const live = useRef(true);
  // The new document is the person's own; whether the source may take its tab is read from the index.
  const connect = useLinkTabs({ sourceId: source.itemId, targetId: null, client, remember: kind });
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const steps = draftSteps(kind, outline.points);
  const cost = draftCost(steps);
  const busy = phase.at === 'making';
  const title = `Send to ${kind === 'slides' ? 'Slide Deck' : 'Infographic'}`;

  const make = async () => {
    const named = name.trim();
    if (busy || !named) return;
    setError(null);
    setPhase({ at: 'making' });
    const run = { cancelled: false, tab: openPendingTab() };
    making.current = run;
    const ask = { kind, name: named, sourceId: source.itemId, attempt: attempt.id() };
    try {
      const { item, link } = await client.newDocumentForSend(ask);
      if (!run.cancelled) attempt.done();
      const trash = () => void client.deleteItem(item.id).catch(() => undefined);
      // Cancelled while the index made it: nothing is left behind.
      if (run.cancelled) return trash();
      const madeName = item.title || named;
      // Linked before the tab is pointed at it, so the document opens with its tab back in place. A link that fails
      // says so in its own toast and never undoes the send.
      await connect.finish(item.id, { source: source.title, target: madeName });
      // Cancelled while it linked: the Trash takes its tabs out of the source too.
      if (run.cancelled) return trash();
      workbench.track('UI', 'Created', 'SendToDocument');
      const drafting = `${link}#${documentSendFragment({ kind, prompt: outline.markdown })}`;
      const opened = !!run.tab && !run.tab.closed;
      if (opened) run.tab!.location.href = drafting;
      // A browser that held the tab back: the link carries the words, so opening it drafts; once opened, it only opens.
      const open = opened ? link : drafting;
      toast.success(`${noun} made: ${madeName}`, {
        action: { label: `Open ${noun}`, onSelect: () => window.open(open, '_blank', 'noopener') },
      });
      if (!live.current) return;
      setPhase({ at: 'made', link: open, name: madeName });
    } catch (err) {
      run.tab?.close();
      if (run.cancelled) {
        // Its answer never came, so a document may be there: asked for once more by the same attempt, then binned.
        if (maybeMade(err))
          void client
            .newDocumentForSend(ask)
            .then(({ item }) => client.deleteItem(item.id))
            .catch(() => undefined);
        return;
      }
      workbench.track('UI', 'Refused', 'SendToDocument');
      if (!live.current) return;
      setPhase({ at: 'idle' });
      setError(refusal(err));
    } finally {
      if (making.current === run) making.current = null;
    }
  };

  const cancel = () => {
    const run = making.current;
    if (run) {
      run.cancelled = true;
      run.tab?.close();
      making.current = null;
      attempt.done();
      setPhase({ at: 'idle' });
      return;
    }
    onClose();
  };

  const made = phase.at === 'made' ? phase : null;

  return (
    <Dialog
      open
      // Escape goes back to the tiles from the step, and closes once the document is made.
      onClose={made ? onClose : onBack}
      // Nothing closes it while the document is being made: Cancel stops that first.
      beforeClose={() => !busy}
      titleId={titleId}
      size="lg"
      phoneSheet
    >
      <HeroDialogHeader
        art={sendToHeroArt}
        titleId={titleId}
        title={title}
        subtitle={`AI drafts a new ${noun.toLowerCase()} in livedocuments from what's selected.`}
        help={workbenchHelp('sendTo')}
        onClose={busy ? undefined : onClose}
        {...(busy || made ? {} : { onBack })}
      />
      <form
        className="flex min-h-0 flex-1 flex-col"
        aria-labelledby={titleId}
        onSubmit={(e) => {
          e.preventDefault();
          void make();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5 sm:px-6">
          {made ? (
            <section
              role="status"
              data-send-to-made=""
              className="flex flex-col items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50"
            >
              <p className="text-sm text-slate-700 dark:text-slate-200">
                Your {noun.toLowerCase()} <strong className="font-semibold">{made.name}</strong> is
                being drafted in livedocuments. Its pages appear as AI makes them, and you can
                cancel there.
              </p>
              <a
                href={made.link}
                target="_blank"
                rel="noopener noreferrer"
                data-send-to-open=""
                className="inline-flex min-h-11 items-center rounded-lg bg-brand-700 px-3.5 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:min-h-9 dark:bg-brand-600 dark:hover:bg-brand-500"
              >
                Open {noun}
              </a>
            </section>
          ) : (
            <>
              <section aria-label="What's sent" className="flex flex-col gap-2">
                <h3 className={LABEL}>What&apos;s sent</h3>
                <blockquote
                  data-send-to-outline=""
                  className="relative max-h-[9rem] overflow-hidden rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-700 before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-500 after:pointer-events-none after:absolute after:inset-x-0 after:top-[7rem] after:bottom-0 after:bg-gradient-to-t after:from-slate-50 after:to-transparent dark:border-slate-700/70 dark:bg-slate-800/60 dark:text-slate-200 dark:after:from-slate-800/90"
                >
                  {outline.markdown}
                </blockquote>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {outline.items} item{outline.items === 1 ? '' : 's'}
                  {outline.links ? `, ${outline.links} arrow${outline.links === 1 ? '' : 's'}` : ''}
                  .{' '}
                  {outline.cut
                    ? 'The selection was too long to send whole: the start of it is sent.'
                    : 'Only these words go to AI.'}
                </p>
              </section>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={nameId} className={LABEL}>
                  Name
                </label>
                <TextInput
                  id={nameId}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={DOCUMENT_SEND_NAME_MAX}
                  readOnly={busy}
                />
              </div>
              {/* Nothing changes while the document is being made: the link reads the switches when it lands. */}
              <fieldset disabled={busy} className="contents">
                <legend className="sr-only">Connecting</legend>
                <LinkTabsOption
                  link={connect}
                  sourceApp={app}
                  targetApp="livedocuments"
                  names={{ source: source.title, target: name }}
                />
              </fieldset>
              <WorkbenchAiSource id={costId} spaceId={OWN_MY_WORK} allowance={cost} />
              {busy ? (
                <div role="status" data-send-to-making="" className="flex flex-col gap-2">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Making the {noun.toLowerCase()}…
                  </p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full w-1/3 animate-pulse rounded-full bg-brand-500" />
                  </div>
                </div>
              ) : null}
              {error ? (
                <p ref={intoView} role="alert" className="text-sm text-red-600 dark:text-red-300">
                  {error}
                </p>
              ) : null}
            </>
          )}
        </div>
        <DialogFooter>
          {made ? (
            <Button type="button" onClick={onClose} className="shrink-0">
              Done
            </Button>
          ) : (
            <>
              <Button type="button" variant="secondary" onClick={cancel} className="shrink-0">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy || !name.trim()}
                className="shrink-0 whitespace-nowrap"
                aria-describedby={costId}
              >
                <SparkleIcon size={14} aria-hidden />
                {busy ? 'Making…' : `Make ${noun}`}
              </Button>
            </>
          )}
        </DialogFooter>
      </form>
    </Dialog>
  );
}
