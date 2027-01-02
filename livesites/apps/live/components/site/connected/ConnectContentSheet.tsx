'use client';
// Connect Content (docs/specs/050-connected-content/connected-content.md "Connect Content"): the sheet that links a
// connected section to its source. A side sheet on the canvas's right on a desktop, a bottom sheet on a phone. Pick
// one of the person's items, choose how it shows, see it drawn in the site's theme, read the sentence on making it
// public, then Connect: the link (and an Articles section's post page) as one undo step.
import { useMemo, useState } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { useEscape } from '@liveworkspace/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { isConnectedKind, type Site, type SiteSection } from '@livesites/design/site';
import { connectedShowOf, kindLabel } from '@livesites/templates/site';
import type { ListedSource } from '@liveworkspace/connected-content';
import { useAutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import { ConnectOffers } from '@/components/offers/lazy';
import { RepublishChoice } from '@/components/shortcuts/lazy';
import { useToast } from '@/hooks/ui/useToast';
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
import { useConnectChoices } from './useConnectChoices';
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
  const patch = (p: Partial<ConnectDraft>) => setDraft((d) => ({ ...d, ...p }));
  // Escape closes the sheet wherever focus is: in it, on the canvas, or nowhere after a click on its preview. It is
  // the sheet's alone, ahead of the editor's own Escape (which would clear the selection), as a popover's is.
  useEscape(onClose, { capture: true, stopPropagation: true });

  // A plan's forms or cards, a design's pages, a diagram's tabs, once one is picked.
  const pickedId = draft.picked?.itemId ?? null;
  const { state: choices, retry } = useConnectChoices(kind, ownerId, pickedId, (fn) =>
    setDraft((d) => ({ ...d, ...fn(d) })),
  );

  // A plan's cards wait for its fields, so the first read asks for the ones mapped and there is only one.
  const source = useMemo(
    () => (kind === 'cards' && !draft.cardsOutline ? null : draftSource(kind, draft)),
    [kind, draft],
  );
  const state = useSourceState(source);
  const routeProblem =
    kind === 'articles' && draft.postsOn ? postsRouteProblem(site, draft.postsUnder) : null;
  const readable = !!state && typeof state === 'object' && 'kind' in state;
  const canConnect = !!source && readable && !routeProblem;

  // Republish When This Changes, set by the rule Connect writes (docs/specs/013-workspace/automations.md
  // "Shortcuts"); null until it is touched. `left`: what this section showed, once nothing else on the site shows it.
  const access = useAutomationsAccess();
  const toast = useToast();
  const [republish, setRepublish] = useState<boolean | null>(null);
  const was = section.source;
  const left =
    was &&
    was.itemId !== pickedId &&
    !site.sections.some((s) => s.id !== section.id && s.source?.itemId === was.itemId)
      ? { id: was.itemId, name: was.name || KIND_APP[kind] }
      : null;

  const pick = (item: ListedSource) =>
    setDraft((d) => ({
      ...d,
      picked: item,
      ...(item.itemId !== d.picked?.itemId
        ? {
            form: null,
            formChoices: [],
            designTab: null,
            designPages: [],
            pages: [],
            diagramChoices: [],
            diagramTabs: [],
            cardsOutline: null,
            board: '',
            column: '',
            cardType: '',
            sheet: '',
            groupBy: '',
            where: '',
            is: '',
            sortBy: '',
            reverse: false,
            slots: {},
            slide: '',
          }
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
    track(
      'Element',
      'Added',
      `SiteConnected${kindLabel(kind).replace(/s$/, '').replace(/\s+/g, '')}`,
    );
    setSiteEditor({ panel: null, connectFor: null, selection: { sectionId: section.id } });
    if (access && (republish !== null || left))
      void import('@/components/shortcuts/republish')
        .then((m) =>
          m.applyRepublish(access, {
            source: { id: source.itemId, name: source.name || KIND_APP[kind] },
            left,
            want: republish,
          }),
        )
        .catch(() =>
          toast.error(
            'Connected, but couldn’t set it to republish. Turn that on in the section’s settings.',
          ),
        );
  };

  return (
    <SitePanel
      name="Connect Content"
      title="Connect Content"
      help="dataElements"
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
              <Callout
                tone="warning"
                size="md"
                role="alert"
                action={{ label: 'Try Again', onSelect: retry }}
              >
                {choices.error}
              </Callout>
            ) : (
              <ShowOptions
                kind={kind}
                draft={draft}
                onChange={patch}
                routeProblem={routeProblem}
                loadingChoices={choices === 'loading'}
                state={state}
              />
            )}
            {source && state ? (
              <>
                <ConnectedPreview site={site} section={section} source={source} state={state} />
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {publicSentence(source)}
                </p>
                {access ? (
                  <RepublishChoice
                    source={{ id: source.itemId, name: source.name ?? '' }}
                    was={left?.id ?? null}
                    value={republish}
                    onChange={setRepublish}
                  />
                ) : null}
                {access && section.source?.itemId === pickedId ? <ConnectOffers /> : null}
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </SitePanel>
  );
}
