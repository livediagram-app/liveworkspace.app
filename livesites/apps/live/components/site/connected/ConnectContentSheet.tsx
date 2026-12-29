'use client';
// Connect Content (docs/specs/050-connected-content/connected-content.md "Connect Content"): the sheet that links a
// connected section to its source. A side sheet on the canvas's right on a desktop, a bottom sheet on a phone. Pick
// one of the person's items, choose how it shows, see it drawn in the site's theme, read the sentence on making it
// public, then Connect: the link (and an Articles section's post page) as one undo step.
import { useEffect, useMemo, useState } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { useEscape } from '@liveworkspace/ui';
import { isConnectedKind, type Site, type SiteSection } from '@livesites/design/site';
import { connectedShowOf, kindLabel } from '@livesites/templates/site';
import type { ListedSource } from '@liveworkspace/connected-content';
import { connectedApi, ConnectedError } from '@/lib/api/connected';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { SitePanel } from '../site-ui';
import { useSite } from '../useSite';
import {
  connectSection,
  defaultPostsRoute,
  postsRouteProblem,
  postsUnderOf,
} from './connect-actions';
import { draftFrom, draftSource, type ConnectDraft } from './connect-draft';
import { primeConnected, useSourceState } from './connected-store';
import { KIND_APP, SHEET_LINE, publicSentence } from './connected-words';
import { ConnectedPreview } from './ConnectedPreview';
import { ShowOptions } from './ShowOptions';
import { SourceList } from './SourceList';
import { useConnectedOwner } from './useConnectedReads';

export function ConnectContentSheet() {
  const { site, commit } = useSite();
  const sectionId = useSiteEditor((s) => s.connectFor);
  const section = site?.sections.find((s) => s.id === sectionId);
  const close = () => setSiteEditor({ panel: null, connectFor: null });
  if (!site || !section || !isConnectedKind(section.kind)) return null;
  return <Sheet key={section.id} site={site} section={section} commit={commit} onClose={close} />;
}

function Sheet({
  site,
  section,
  commit,
  onClose,
}: {
  site: Site;
  section: SiteSection;
  commit: (fn: (s: Site) => Site) => void;
  onClose: () => void;
}) {
  const kind = section.kind as Parameters<typeof draftSource>[0];
  const ownerId = useConnectedOwner();
  const [draft, setDraft] = useState<ConnectDraft>(() =>
    draftFrom(
      section.source,
      postsUnderOf(site, section.source) ?? defaultPostsRoute(site, section.pageId),
      // A section inserted from a gallery card opens on that card's Show.
      connectedShowOf(section.variant),
    ),
  );
  const [answered, setAnswered] = useState<{ key: string; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const patch = (p: Partial<ConnectDraft>) => setDraft((d) => ({ ...d, ...p }));
  // Escape closes the sheet wherever focus is: in it, on the canvas, or nowhere after a click on its preview. It is
  // the sheet's alone, ahead of the editor's own Escape (which would clear the selection), as a popover's is.
  useEscape(onClose, { capture: true, stopPropagation: true });

  // A plan's forms or a design's pages, once one is picked.
  const pickedId = draft.picked?.itemId ?? null;
  const needsChoices = kind === 'form' || kind === 'design';
  const choicesKey = `${pickedId ?? ''}\n${attempt}`;
  const choices: 'idle' | 'loading' | { error: string } =
    !needsChoices || !pickedId
      ? 'idle'
      : answered?.key !== choicesKey
        ? 'loading'
        : answered.error
          ? { error: answered.error }
          : 'idle';
  useEffect(() => {
    if (!ownerId || !pickedId || (kind !== 'form' && kind !== 'design')) return;
    const ctl = new AbortController();
    const fail = (err: unknown) => {
      if (ctl.signal.aborted) return;
      setAnswered({
        key: choicesKey,
        error: err instanceof ConnectedError ? err.message : "Couldn't open it. Try again.",
      });
    };
    if (kind === 'form')
      connectedApi.forms(ownerId, pickedId, ctl.signal).then((forms) => {
        setAnswered({
          key: choicesKey,
          error: forms.length
            ? null
            : 'This plan has no published form. Publish one in liveplanner first.',
        });
        setDraft((d) => ({
          ...d,
          formChoices: forms,
          form: forms.find((f) => f.tabId === d.form?.tabId) ?? forms[0] ?? null,
        }));
      }, fail);
    else
      connectedApi.designPages(ownerId, pickedId, ctl.signal).then(({ tabId, pages }) => {
        setAnswered({ key: choicesKey, error: null });
        setDraft((d) => ({
          ...d,
          designTab: tabId,
          designPages: pages,
          pages: d.designTab === tabId ? d.pages.filter((p) => pages.some((x) => x.id === p)) : [],
        }));
      }, fail);
    return () => ctl.abort();
  }, [ownerId, pickedId, kind, choicesKey]);

  const source = useMemo(() => draftSource(kind, draft), [kind, draft]);
  const state = useSourceState(source);
  const routeProblem =
    kind === 'articles' && draft.postsOn ? postsRouteProblem(site, draft.postsUnder) : null;
  const readable = !!state && typeof state === 'object' && 'kind' in state;
  const canConnect = !!source && readable && !routeProblem;

  const pick = (item: ListedSource) =>
    setDraft((d) => ({
      ...d,
      picked: item,
      ...(item.itemId !== d.picked?.itemId
        ? { form: null, formChoices: [], designTab: null, designPages: [], pages: [] }
        : {}),
    }));

  const connect = () => {
    if (!source || !canConnect) return;
    if (readable) primeConnected(source, state);
    commit((s) =>
      connectSection(s, section.id, source, {
        postsUnder: kind === 'articles' && draft.postsOn ? draft.postsUnder : null,
      }),
    );
    track('Element', 'Added', `SiteConnected${kindLabel(kind).replace(/s$/, '')}`);
    setSiteEditor({ panel: null, connectFor: null, selection: { sectionId: section.id } });
  };

  return (
    <SitePanel
      name="Connect Content"
      title="Connect Content"
      help="dataElements"
      side="right"
      width={440}
      onClose={onClose}
      footer={
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-10 cursor-pointer rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConnect}
            onClick={connect}
            className="h-10 flex-1 cursor-pointer rounded-lg bg-cyan-700 px-4 text-sm font-semibold text-white hover:bg-cyan-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
          >
            {!section.source
              ? 'Connect'
              : section.source.itemId === pickedId
                ? 'Save Changes'
                : 'Connect This Instead'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 px-4 py-4">
        <div className="flex items-start gap-3">
          <BrandMark app={KIND_APP[kind]} className="mt-0.5 size-6 shrink-0" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {SHEET_LINE} This section reads from {KIND_APP[kind]}.
          </p>
        </div>
        <SourceList kind={kind} ownerId={ownerId} picked={draft.picked} onPick={pick} />
        {draft.picked ? (
          <>
            <div className="h-px bg-slate-100 dark:bg-slate-800" />
            {typeof choices === 'object' ? (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <p>{choices.error}</p>
                <button
                  type="button"
                  onClick={() => setAttempt((n) => n + 1)}
                  className="mt-2 cursor-pointer font-semibold underline-offset-2 hover:underline"
                >
                  Try Again
                </button>
              </div>
            ) : (
              <ShowOptions
                kind={kind}
                draft={draft}
                onChange={patch}
                routeProblem={routeProblem}
                loadingChoices={choices === 'loading'}
              />
            )}
            {source && state ? (
              <>
                <ConnectedPreview site={site} section={section} source={source} state={state} />
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {publicSentence(source)}
                </p>
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </SitePanel>
  );
}
