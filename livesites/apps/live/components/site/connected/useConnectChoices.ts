'use client';
// The choices a picked source offers before it can show (docs/specs/050-connected-content/connected-content.md
// "Choose how it shows"): a plan's forms, a design's pages, a diagram's tabs, a plan's boards, sheets and card fields. Read
// once per pick (and per Try Again), shared by Connect Content and the Design panel's From.
import { useEffect, useState } from 'react';
import type { ConnectedSectionKind } from '@livesites/design/site';
import { connectedApi, ConnectedError } from '@/lib/api/connected';
import { cardsPatch, type ConnectDraft } from './connect-draft';

export type ChoicesState = 'idle' | 'loading' | { error: string };
type Patch = (d: ConnectDraft) => Partial<ConnectDraft>;

const NEEDS: readonly ConnectedSectionKind[] = ['form', 'design', 'diagram', 'cards'];

/** Reads the picked item's choices and hands them to `apply`. `keepLink` (the Design panel) never moves what the
 *  link already shows, only fills the lists. */
export function useConnectChoices(
  kind: ConnectedSectionKind,
  ownerId: string | null,
  itemId: string | null,
  apply: (patch: Patch) => void,
  keepLink = false,
): { state: ChoicesState; retry: () => void } {
  const [answered, setAnswered] = useState<{ key: string; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const needs = NEEDS.includes(kind);
  const key = `${itemId ?? ''}\n${attempt}`;
  const state: ChoicesState =
    !needs || !itemId
      ? 'idle'
      : answered?.key !== key
        ? 'loading'
        : answered.error
          ? { error: answered.error }
          : 'idle';

  useEffect(() => {
    if (!ownerId || !itemId || !NEEDS.includes(kind)) return;
    const ctl = new AbortController();
    const done = (error: string | null) => {
      if (!ctl.signal.aborted) setAnswered({ key, error });
    };
    const fail = (err: unknown) =>
      done(err instanceof ConnectedError ? err.message : "Couldn't open it. Try again.");
    const signal = ctl.signal;
    if (kind === 'form')
      connectedApi.forms(ownerId, itemId, signal).then((forms) => {
        done(
          forms.length
            ? null
            : 'This plan has no published form. Publish one in liveplanner first.',
        );
        apply((d) => ({
          formChoices: forms,
          form: forms.find((f) => f.tabId === d.form?.tabId) ?? forms[0] ?? null,
        }));
      }, fail);
    else if (kind === 'design')
      connectedApi.designPages(ownerId, itemId, signal).then(({ tabId, pages }) => {
        done(null);
        apply((d) => ({
          designTab: tabId,
          designPages: pages,
          pages: d.designTab === tabId ? d.pages.filter((p) => pages.some((x) => x.id === p)) : [],
        }));
      }, fail);
    else if (kind === 'diagram')
      connectedApi.diagramTabs(ownerId, itemId, signal).then((tabs) => {
        done(tabs.length ? null : 'This diagram has no tabs to show yet.');
        apply((d) => {
          if (keepLink) return { diagramChoices: tabs };
          const kept = d.diagramTabs.filter((t) => tabs.some((x) => x.id === t));
          return {
            diagramChoices: tabs,
            diagramTabs: kept.length ? kept : tabs[0] ? [tabs[0].id] : [],
          };
        });
      }, fail);
    else
      connectedApi.planCards(ownerId, itemId, signal).then((outline) => {
        done(null);
        apply((d) => {
          if (keepLink) return { cardsOutline: outline };
          const board = outline.boards.find((b) => b.id === d.board);
          const got = {
            ...d,
            cardsOutline: outline,
            board: board ? board.id : '',
            column: board?.columns.some((c) => c.status === d.column) ? d.column : '',
            cardType: outline.types.some((t) => t.id === d.cardType) ? d.cardType : '',
          };
          // Every slot is written from here on by its field's id.
          return { ...got, ...cardsPatch(got, {}) };
        });
      }, fail);
    return () => ctl.abort();
    // oxlint-disable-next-line react/exhaustive-deps -- `apply` is a setter wrapper made each render; the pick leads
  }, [ownerId, itemId, kind, key, keepLink]);

  return { state, retry: () => setAttempt((n) => n + 1) };
}
