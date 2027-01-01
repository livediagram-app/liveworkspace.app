'use client';
// The Design panel's From (docs/specs/050-connected-content/connected-content.md "On the canvas"): a connected
// section's source, its logo and name, Live in green (or Couldn't Read in amber, with Try Again), how it shows, and
// Edit in its app, Refresh, Change Source and Disconnect. For someone who may keep the site's rules, Republish When This
// Changes under them (docs/specs/013-workspace/automations.md "Shortcuts").
import { useState } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import {
  CONNECTED_KINDS,
  isConnected,
  isConnectedKind,
  type SectionSource,
  type SiteSection,
} from '@livesites/design/site';
import { PanelSection } from '../site-ui';
import { useSite } from '../useSite';
import { connectSection, postsRouteProblem, postsUnderOf } from './connect-actions';
import { draftFrom, draftSource, linkShows, type ConnectDraft } from './connect-draft';
import { useSourceState } from './connected-store';
import { updatedWords } from './connected-words';
import { useAutomationsAccess } from '@liveworkspace/automations-ui/AutomationsContext';
import { RepublishRow } from '@/components/shortcuts/lazy';
import { openPublish } from '@/components/publish/publish-store';
import { useChangedSourcesToPublish } from '@/components/publish/usePublishStatus';
import { ShowOptions } from './ShowOptions';
import { useConnectChoices } from './useConnectChoices';
import { useConnectedActions } from './useConnectedActions';
import { useConnectedOwner } from './useConnectedReads';

const LINK =
  'cursor-pointer text-xs font-semibold text-cyan-700 underline-offset-2 hover:underline dark:text-cyan-300';

export function ConnectedFrom({ section }: { section: SiteSection }) {
  const actions = useConnectedActions(section);
  if (!isConnectedKind(section.kind) || !actions) return null;
  const app = CONNECTED_KINDS[section.kind];
  if (!isConnected(section))
    return (
      <PanelSection title="From">
        <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
          Not connected yet. Choose what this section shows from {app}.
        </p>
        <button type="button" onClick={actions.change} className={LINK}>
          Connect Content
        </button>
      </PanelSection>
    );
  return <Linked section={section} source={section.source} app={app} actions={actions} />;
}

function Linked({
  section,
  source,
  app,
  actions,
}: {
  section: SiteSection;
  source: SectionSource;
  app: (typeof CONNECTED_KINDS)[keyof typeof CONNECTED_KINDS];
  actions: NonNullable<ReturnType<typeof useConnectedActions>>;
}) {
  const { site, commit } = useSite();
  const rules = useAutomationsAccess();
  const state = useSourceState(source);
  const failed = !!state && typeof state === 'object' && 'error' in state;
  const updated = useChangedSourcesToPublish().some((c) => c.sectionIds.includes(section.id));
  const postsUnder = site ? (postsUnderOf(site, source) ?? '/journal') : '/journal';
  const [own, setDraft] = useState<ConnectDraft>(() => draftFrom(source, postsUnder));
  const draft = { ...own, ...linkShows(source) };
  // A diagram's tab names and a plan's boards, for their choices here; what the link shows stays.
  const ownerId = useConnectedOwner();
  const listsFor = source.kind === 'diagram' || source.kind === 'cards' ? source.itemId : null;
  const { state: choices, retry } = useConnectChoices(
    source.kind,
    ownerId,
    listsFor,
    (fn) => setDraft((d) => ({ ...d, ...fn(d) })),
    true,
  );
  if (!site) return null;
  const kind = source.kind;
  const routeProblem =
    kind === 'articles' && draft.postsOn ? postsRouteProblem(site, draft.postsUnder) : null;
  // Each choice is written at once, one undo step each, as the panel's other settings are.
  const change = (patch: Partial<ConnectDraft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    const link = draftSource(kind, next);
    if (!link) return;
    const problem =
      kind === 'articles' && next.postsOn ? postsRouteProblem(site, next.postsUnder) : null;
    if (problem) return;
    commit((s) =>
      connectSection(s, section.id, link, {
        postsUnder: kind === 'articles' && next.postsOn ? next.postsUnder : null,
      }),
    );
  };
  return (
    <PanelSection title="From">
      <div className="mb-3 flex items-start gap-2.5">
        <BrandMark app={app} className="size-5 shrink-0" />
        {/* The whole name, on as many lines as it takes: nothing here shows it otherwise. */}
        <span className="min-w-0 flex-1 break-words text-sm font-medium text-slate-900 dark:text-slate-100">
          {source.name || app}
        </span>
        {failed ? (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <span className="text-optical-line">Couldn’t Read</span>
          </span>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
            <span className="text-optical-line">Live</span>
          </span>
        )}
      </div>
      {failed ? (
        <p className="mb-3 text-xs text-amber-800 dark:text-amber-200">
          {failed ? state.error : null}{' '}
          <button type="button" onClick={actions.refresh} className={LINK}>
            Try Again
          </button>
        </p>
      ) : null}
      {updated && !failed ? (
        <p className="mb-3 text-xs text-amber-800 dark:text-amber-200">
          {updatedWords(kind)}.{' '}
          <button type="button" onClick={() => openPublish()} className={LINK}>
            Publish to Show It
          </button>
        </p>
      ) : null}
      {kind === 'docs' ? null : (
        <div className="mb-3">
          {kind === 'cards' && typeof choices === 'object' && !failed ? (
            <p className="text-xs text-amber-800 dark:text-amber-200">
              {choices.error}{' '}
              <button type="button" onClick={retry} className={LINK}>
                Try Again
              </button>
            </p>
          ) : kind === 'cards' && typeof choices === 'object' ? null : (
            <ShowOptions
              kind={kind}
              draft={draft}
              onChange={change}
              routeProblem={routeProblem}
              loadingChoices={kind === 'cards' && choices === 'loading'}
              state={state}
            />
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {actions.href ? (
          <a href={actions.href} target="_blank" rel="noopener noreferrer" className={LINK}>
            Edit in {app}
          </a>
        ) : null}
        <button type="button" onClick={actions.refresh} className={LINK}>
          Refresh
        </button>
        <button type="button" onClick={actions.change} className={LINK}>
          Change Source
        </button>
        <button type="button" onClick={actions.disconnect} className={LINK}>
          Disconnect
        </button>
      </div>
      {rules ? <RepublishRow source={{ id: source.itemId, name: source.name || app }} /> : null}
    </PanelSection>
  );
}
