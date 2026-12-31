'use client';

// A diagram kept in GitHub that locks under somebody with it open (docs/specs/027-repositories/github-diagrams.md
// "Unsaved when it locks"): the first lock, Give Up, the idle hour, a lock from another tab, back online, a merge or a
// close. Whichever it is, what they have in hand is settled while the editor still takes it, sent for History, and only
// then does the screen go back to the diagram as it stands. What can't go there is said, with a copy to take.
import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Tab } from '@livediagram/document';
import { onBeforeRevertReload } from '@liveworkspace/snapshots/client';
import { useToast } from '@liveworkspace/ui/toast';
import { openToolFromTools } from '@liveworkspace/workbench/components/chrome/tools-door';
import { writeClipboardText } from '@liveworkspace/workbench/components/selection-menu/selection-clipboard';
import { useAssignRef, useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { noteSaveFailing, noteTabTooLarge } from '@liveworkspace/workbench/lib/save-health';
import { registerUnsavedWork } from '@liveworkspace/workbench/lib/unsaved-work';
import { computeTabSaveDiff } from '@/app/document/[id]/editor-page-helpers';
import { apiDiscardDraft, apiGithubLate, apiSaveDocumentMeta } from '@/lib/api-client';
import { freezeGithubKeep, githubShutNow, onBeforeGithubShut } from '@/lib/github-keep-store';
import { lateEditsOf, leaveLateNote, takeLateNote, type LateEdits } from '@/lib/late-edits';
import { settleWork } from '@/lib/settle-work';

/** How often it asks again while the api still counts this person as the one editing (their lock is being made). */
export const LATE_OPEN_WAIT_MS = 1_000;
const LATE_OPEN_TRIES = 20;
const TOAST_KEY = 'github-late';

/** The deck's part, filled by the slice that owns it: what it had not saved, and how it lets go of that. */
export type UnsavedDeck = {
  unsaved: () => { presentation: string | null } | null;
  drop: () => void;
};

// `unsent`: no answer, so it may be tried again. `refused`: it can't go to History at all.
type Outcome = 'history' | 'same' | 'open' | 'refused' | 'unsent';
type Say = (
  documentId: string,
  outcome: Outcome,
  edits: LateEdits,
  tabIds: readonly string[],
) => void;
type Sending = { edits: LateEdits; tabIds: string[]; outcome: Promise<Outcome> };

export function useLateEdits(input: {
  documentId: string | null;
  hydrated: boolean;
  selfId: string;
  shareCode: string | null;
  /** May change the diagram when it isn't shut, and may change all of it (what History takes). */
  edits: boolean;
  editsWhole: boolean;
  documentName: string;
  tabsRef: MutableRefObject<Tab[]>;
  lastSavedTabsRef: MutableRefObject<Tab[]>;
  lastSavedNameRef: MutableRefObject<string>;
  loadedTabIdsRef: MutableRefObject<Set<string>>;
  deckRef: MutableRefObject<UnsavedDeck | null>;
  resetTabs: (tabs: Tab[]) => void;
  resync: () => Promise<unknown>;
  /** Shuts the open editor and lets go of the selection. */
  letGo: () => void;
  setSaved: () => void;
}): { sendDraft: (draft: Tab) => void } {
  const latest = useLatest(input);
  const toast = useToast();
  const sending = useRef<Sending | null>(null);
  const reloading = useRef(false);

  const sayRef = useRef<Say>(() => {});
  const send = useCallback(
    async (documentId: string, edits: LateEdits): Promise<Outcome> => {
      const { selfId, shareCode, editsWhole } = latest.current;
      if (!editsWhole) return 'refused';
      for (let tries = 0; ; tries++) {
        let kept: Outcome;
        try {
          kept = await apiGithubLate(selfId, documentId, shareCode, edits.body);
        } catch (err) {
          console.warn('[github] late edits not sent', { documentId, err: String(err) });
          return 'unsent';
        }
        // The api still has this person editing. A page about to load again, or a diagram open again, saves them itself.
        if (kept !== 'open' || reloading.current || !githubShutNow(documentId)) return kept;
        if (tries >= LATE_OPEN_TRIES) return 'refused';
        await new Promise((done) => setTimeout(done, LATE_OPEN_WAIT_MS));
      }
    },
    [latest],
  );

  const say = useCallback(
    (documentId: string, outcome: Outcome, edits: LateEdits, tabIds: readonly string[]) => {
      const { unfinished } = edits;
      if (outcome === 'open' || (outcome === 'same' && !unfinished)) return;
      const copy = async (text: string) => {
        if (await writeClipboardText(text)) toast.success('Copied.');
        else toast.error("Couldn't copy. Allow clipboard access and try again.");
        // Up again until the person closes it: this may be the only place they are.
        sayRef.current(documentId, outcome, edits, tabIds);
      };
      if (outcome === 'history') {
        for (const id of tabIds) apiDiscardDraft(latest.current.selfId, documentId, id);
        toast.action({
          key: TOAST_KEY,
          message: unfinished
            ? "This diagram locked while you were editing. Your unsaved edits are in History, but not the form you hadn't finished. Copy its text to keep it."
            : 'This diagram locked while you were editing. Your unsaved edits are in History.',
          important: true,
          // Up until it is closed: the person may be away from the screen, or just back at it.
          sticky: true,
          actions: [
            { label: 'Open History', onSelect: () => void openToolFromTools('item-history') },
            ...(unfinished ? [{ label: 'Copy Text', onSelect: () => void copy(unfinished) }] : []),
          ],
        });
        return;
      }
      // Unchanged but for a form: that alone is left to copy.
      const { elements } = outcome === 'same' ? NO_EDITS.copy : edits.copy;
      const words =
        outcome === 'same'
          ? unfinished!
          : [edits.copy.words, unfinished].filter(Boolean).join('\n') || null;
      toast.action({
        key: TOAST_KEY,
        message:
          outcome === 'unsent'
            ? "This diagram locked before your last edits were saved, and livediagram didn't answer. Copy them or try again."
            : elements === null && words === null
              ? "This diagram locked before your last changes were saved, so they weren't kept."
              : 'This diagram locked before your last edits were saved. Copy them to keep them.',
        tone: 'warning',
        important: true,
        sticky: true,
        actions: [
          ...(elements === null ? [] : [{ label: 'Copy', onSelect: () => void copy(elements) }]),
          ...(words === null
            ? []
            : [
                {
                  label: elements === null ? 'Copy' : 'Copy Text',
                  onSelect: () => void copy(words),
                },
              ]),
          ...(outcome === 'unsent'
            ? [
                {
                  label: 'Try Again',
                  onSelect: () =>
                    void send(documentId, edits).then((next) =>
                      sayRef.current(documentId, next === 'open' ? 'refused' : next, edits, tabIds),
                    ),
                },
              ]
            : []),
        ],
      });
    },
    [toast, latest, send],
  );

  useAssignRef(sayRef, say);

  // Everything in hand settled, and what of it the server lacks; null for nothing.
  const start = useCallback((): Sending | null => {
    const { documentId, hydrated, edits: mayEdit } = latest.current;
    if (!documentId || !hydrated || !mayEdit) return null;
    const unfinished = settleWork().join('\n');
    const now = latest.current;
    const changed = computeTabSaveDiff(
      now.lastSavedTabsRef.current,
      now.tabsRef.current,
      now.lastSavedNameRef.current,
      now.documentName,
      now.loadedTabIdsRef.current,
    );
    const deck = now.deckRef.current?.unsaved() ?? null;
    // The name isn't the repository's: it is saved as ever.
    if (changed.nameChanged && now.editsWhole) {
      const name = now.documentName;
      void apiSaveDocumentMeta(now.selfId, { id: documentId, name }, now.shareCode).then(
        () => void (now.lastSavedNameRef.current = name),
        (err: unknown) => console.warn('[github] name not saved', { documentId, err: String(err) }),
      );
    }
    const none =
      !changed.changedTabs.length && !changed.deletedIds.length && !changed.orderChanged && !deck;
    if (none && !unfinished) return null;
    const edits: LateEdits = {
      ...lateEditsOf({
        tabs: now.tabsRef.current,
        saved: now.lastSavedTabsRef.current,
        changed,
        ...(deck ? { presentation: deck.presentation } : {}),
      }),
      ...(unfinished ? { unfinished } : {}),
    };
    if (none) return { edits, tabIds: [], outcome: Promise.resolve('refused') };
    const tabIds = changed.changedTabs.map((t) => t.id);
    return { edits, tabIds, outcome: send(documentId, edits) };
  }, [latest, send]);

  // The screen back to the diagram as it stands: the last saved copy at once, then as the server has it now.
  const putBack = useCallback(() => {
    const now = latest.current;
    now.deckRef.current?.drop();
    now.resetTabs(now.lastSavedTabsRef.current);
    now.setSaved();
    noteSaveFailing(false);
    noteTabTooLarge(false);
    void now.resync();
  }, [latest]);

  useEffect(
    () =>
      onBeforeGithubShut((id) => {
        const { documentId } = latest.current;
        if (id !== documentId || sending.current || reloading.current) return;
        const field = document.activeElement;
        const run = start();
        if (latest.current.edits) flushSync(() => latest.current.letGo());
        // A comment being written stays as it was: the lock doesn't reach it.
        setTimeout(() => {
          if (
            field instanceof HTMLElement &&
            field.isConnected &&
            document.activeElement === document.body
          )
            field.focus({ preventScroll: true });
        }, 0);
        if (!run) return;
        sending.current = run;
        void run.outcome.then((outcome) => {
          // A reload that came meanwhile says it once the page is back.
          if (reloading.current) return;
          sending.current = null;
          if (outcome !== 'open') putBack();
          say(id, outcome, run.edits, run.tabIds);
        });
      }),
    [latest, start, putBack, say],
  );

  // The diagram's content was replaced, so the page is about to load it again: not before this is kept.
  useEffect(
    () =>
      onBeforeRevertReload(() => {
        const { documentId } = latest.current;
        const run = sending.current ?? start();
        if (!run || !documentId) return null;
        reloading.current = true;
        freezeGithubKeep(documentId);
        return run.outcome.then((outcome) => {
          sending.current = null;
          // Not a lock: the page leaves its own drafts, as it does for any revert.
          if (outcome === 'open') flushSync(() => freezeGithubKeep(null));
          if (outcome === 'open' || (outcome === 'same' && !run.edits.unfinished)) return true;
          const all = outcome === 'history' && !run.edits.unfinished;
          const left = leaveLateNote({
            documentId,
            // The same but for a form: that alone is said.
            outcome: outcome === 'same' ? 'refused' : outcome,
            tabIds: run.tabIds,
            edits: all
              ? null
              : outcome === 'same'
                ? { ...NO_EDITS, unfinished: run.edits.unfinished! }
                : run.edits,
          });
          if (left || all) return true;
          // Nowhere to hold it across the load: this page is the only place it is.
          reloading.current = false;
          say(documentId, outcome, run.edits, run.tabIds);
          return false;
        });
      }),
    [latest, start, say],
  );

  // A page the app would load again on its own waits for it.
  useEffect(() => registerUnsavedWork(() => sending.current !== null), []);

  const { documentId, hydrated } = input;
  useEffect(() => {
    if (!hydrated || !documentId) return;
    const note = takeLateNote(documentId);
    if (note) say(documentId, note.outcome, note.edits ?? NO_EDITS, note.tabIds);
  }, [hydrated, documentId, say]);

  // Unsaved edits this browser kept from an earlier visit, found with the diagram shut.
  const sendDraft = useCallback(
    (draft: Tab) => {
      const { documentId: id, lastSavedTabsRef } = latest.current;
      if (!id) return;
      const edits = lateEditsOf({
        tabs: [draft],
        saved: lastSavedTabsRef.current,
        changed: { changedTabs: [draft], deletedIds: [], orderChanged: false },
      });
      // Only its content: where the tab sits is as the diagram has it.
      const { order: _order, ...body } = edits.body;
      const only = { ...edits, body };
      void send(id, only).then((outcome) =>
        say(id, outcome === 'open' ? 'refused' : outcome, only, [draft.id]),
      );
    },
    [latest, send, say],
  );
  return { sendDraft };
}

const NO_EDITS: LateEdits = { body: { tabs: [] }, copy: { elements: null, words: null } };
