'use client';
// The Dashboard (docs/specs/040-publishing/site-dashboard.md): what stands in the page canvas's place while the sidebar's
// switch is on Dashboard. In order: the live site, what needs its people, its visits and where they came from, its pages.
// Loaded when it is first opened.
import { useMemo, useState, type ReactNode } from 'react';
import { Button, CompactEmptyState, lucideGlyph } from '@livesites/ui';
import { openEnquiries } from '@/components/enquiries/enquiries-store';
import {
  lucideChartLine,
  lucideLink,
  lucideLock,
  lucideRefreshCw,
  lucideRocket,
} from '@liveworkspace/icons/lucide';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { useAuthHrefs } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { buttonClassName } from '@livesites/ui';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { SocialPictureWindow } from '@/components/publish/pictures/SocialPictureWindow';
import {
  openPublish,
  refreshPublishStatus,
  usePublishState,
} from '@/components/publish/publish-store';
import { usePublishStatus } from '@/components/publish/usePublishStatus';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { planTabHref } from '../connected/connected-words';
import { PageSettingsPopover } from '../pages/PageSettingsPopover';
import { setSiteEditor } from '../site-editor-store';
import { useGlideToSection } from '../useGlideToSection';
import { useSite } from '../useSite';
import { editedPages, pageRows, sinceWords } from './dashboard-model';
import { answersSoFar, fixesByPage, type NeedsItem } from './dashboard-problems';
import {
  markAnswersSeen,
  refreshDashboard,
  useDashboard,
  useDashboardReads,
} from './dashboard-store';
import { useWatchParts } from './current-part';
import { useBelowReady } from './useBelowReady';
import { DashboardOffers } from '@/components/offers/lazy';
import { TimedSections } from '@/components/timed/TimedSections';
import { CardTitle, CopyLink, DashCard, TOUCH, type DashPart } from './dash-ui';
import { LiveCard } from './LiveCard';
import { NeedsYouCard } from './NeedsYouCard';
import { PagesCard } from './PagesCard';
import { useNeeds } from './useNeeds';
import { CameFromCard, VisitsCard } from './VisitsCard';

const ChartIcon = lucideGlyph(lucideChartLine, 18);
const LinkIcon = lucideGlyph(lucideLink, 18);
const LockIcon = lucideGlyph(lucideLock, 18);
const AgainIcon = lucideGlyph(lucideRefreshCw, 18);
const RocketIcon = lucideGlyph(lucideRocket, 18);

export function SiteDashboard() {
  useDashboardReads();
  const ctx = useOptionalEditorContext();
  const { site, commit } = useSite();
  const status = usePublishStatus();
  const loadError = usePublishState((s) => s.loadError);
  const visits = useDashboard((s) => s.visits);
  const visitsError = useDashboard((s) => s.visitsError);
  const answers = useDashboard((s) => s.answers);
  const needs = useNeeds();
  const ready = useBelowReady(status?.can.signedIn === true);
  useWatchParts(`${!!status}${ready}${visits !== null}`);
  const glideTo = useGlideToSection();
  // What a row's button opened here: the Social Picture window, or a page's settings to name it.
  const [open, setOpen] = useState<{ item: NeedsItem; anchor: HTMLElement } | null>(null);
  const pages = useMemo(
    () => (site ? pageRows(site, visits) : { rows: [], elsewhere: 0 }),
    [site, visits],
  );
  const fixes = useMemo(() => fixesByPage(needs.items), [needs.items]);
  const changed = status?.state === 'live' ? status.changed : undefined;
  const edited = useMemo(() => editedPages(changed ?? []), [changed]);
  if (!site) return null;

  const act = (item: NeedsItem, anchor: HTMLElement) => {
    const { action } = item;
    switch (action.kind) {
      case 'show': {
        const { pageId, sectionId, nodeId } = action.target;
        setSiteEditor({
          view: 'pages',
          pageId,
          selection: nodeId ? { sectionId, nodeId } : { sectionId },
        });
        glideTo(sectionId);
        return;
      }
      case 'publish':
        return openPublish();
      case 'plan':
        window.open(planTabHref(action.planId, action.tabId), '_blank', 'noopener');
        return;
      case 'enquiries':
        openEnquiries(action.sectionId ? { form: action.sectionId } : { filter: 'unsent' });
        if (action.sectionId) void markAnswersSeen(action.sectionId);
        return;
      case 'seen':
        return void markAnswersSeen(action.sectionId);
      default:
        setOpen({ item, anchor });
    }
  };
  const naming = open?.item.action.kind === 'page' ? open.item.action.pageId : null;
  const page = site.pages.find((p) => p.id === naming);
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const siteId = ctx?.siteId ?? null;
  const counted = (visits?.pages.length ?? 0) > 0;

  return (
    <div
      role="tabpanel"
      aria-label="Dashboard"
      id="sidebar-panel-site-dashboard"
      data-site-dashboard=""
      className="@container mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 pb-10 sm:px-6"
    >
      <h2 className="flex min-h-[70px] items-center text-xl font-bold text-slate-900 phone:min-h-0 phone:pb-0 phone:pt-1 dark:text-slate-50">
        Dashboard
      </h2>
      {status ? (
        <LiveCard
          site={site}
          status={status}
          siteName={ctx?.siteName ?? site.settings.name}
          problems={needs.items}
        />
      ) : loadError ? (
        <Blank part="publishing" title="Publishing">
          <CompactEmptyState
            icon={<AgainIcon />}
            title="Your site’s state didn’t load"
            description="Nothing is wrong with the site itself. Try reading it again."
            action={
              <Button size="sm" variant="secondary" onClick={() => void refreshPublishStatus()}>
                Try Again
              </Button>
            }
          />
        </Blank>
      ) : (
        <Waiting part="publishing" className="h-[266px]" />
      )}
      {status?.timed?.length || status?.asks?.some((a) => a.state === 'waiting') ? (
        <DashCard part="timed" label="Timed Changes" tint="violet" className="p-5">
          <div className="flex flex-col gap-6">
            <TimedSections status={status} />
          </div>
        </DashCard>
      ) : null}
      {status && ready ? (
        <NeedsYouCard
          status={status}
          items={needs.items}
          checking={needs.checking}
          unchecked={needs.unchecked}
          answersLine={answersSoFar(answers?.forms ?? [])}
          onAct={act}
        />
      ) : null}
      {status?.state === 'live' && ready ? <DashboardOffers /> : null}
      {status && ready ? (
        <Numbers status={status} error={visitsError !== null && visits === null}>
          {visits && visits.since !== null ? (
            <div className="grid gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <VisitsCard visits={visits} />
              <CameFromCard visits={visits} />
            </div>
          ) : null}
        </Numbers>
      ) : null}
      {(status && ready) || (!status && loadError) ? (
        <PagesCard
          site={site}
          rows={pages.rows}
          elsewhere={pages.elsewhere}
          counted={counted}
          edited={edited}
          fixes={fixes}
          onOpenPage={(pageId) => setSiteEditor({ view: 'pages', pageId, selection: null })}
        />
      ) : (
        <Waiting part="below" className="h-[720px]" />
      )}
      <p className="px-1 text-[13px] text-pretty text-slate-600 dark:text-slate-400">
        {sinceWords(visits ?? { since: null, today: '' })}{' '}
        <HelpArticleLink article="siteDashboard" variant="text" label="How Visits Are Counted" />
      </p>

      {open?.item.action.kind === 'picture' && status && ownerId && siteId ? (
        <SocialPictureWindow
          site={site}
          commit={commit}
          ownerId={ownerId}
          siteId={siteId}
          uploadOnly={!!ctx?.workbenchMode}
          anchor={open.anchor}
          onClose={() => setOpen(null)}
          status={status}
        />
      ) : null}
      {page && open ? (
        <PageSettingsPopover
          site={site}
          page={page}
          anchor={open.anchor}
          commit={commit}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

/** Visits and Came From, or the designed card that says why there are none to show. */
function Numbers({
  status,
  error,
  children,
}: {
  status: PublishStatus;
  error: boolean;
  children: ReactNode;
}) {
  const { signInHref } = useAuthHrefs();
  const since = useDashboard((s) => s.visits?.since ?? null);
  const read = useDashboard((s) => s.visits !== null);
  if (since !== null && status.can.signedIn) return children;
  const url = status.state === 'live' ? (status.address?.url ?? null) : null;
  const visits = !status.can.signedIn ? (
    <CompactEmptyState
      icon={<LockIcon />}
      title="Sign in to see visits"
      description="A site’s numbers are for its signed-in Editors."
      action={
        <a href={signInHref} className={buttonClassName({ size: 'sm', className: TOUCH })}>
          <span className="text-optical-centre">Sign In</span>
        </a>
      }
    />
  ) : error ? (
    <CompactEmptyState
      icon={<AgainIcon />}
      title="Visits didn’t load"
      description="They are still being counted. Try reading them again."
      action={
        <Button
          size="sm"
          variant="secondary"
          className={TOUCH}
          onClick={() => void refreshDashboard()}
        >
          Try Again
        </Button>
      }
    />
  ) : !read ? null : status.state === 'never' || !url ? (
    <CompactEmptyState
      icon={<RocketIcon />}
      title="Visits start when you publish"
      description="Each visit is counted with no cookies, and nothing about the visitor is kept."
    />
  ) : (
    <CompactEmptyState
      icon={<ChartIcon />}
      title="No visits yet"
      description="Share the address and the first visit shows here within a few minutes."
      action={<CopyLink url={url} />}
    />
  );
  return (
    <div className="grid gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {visits ? (
        <Blank part="visits" title="Visits">
          {visits}
        </Blank>
      ) : (
        <Waiting part="visits" className="h-64" />
      )}
      <Blank part="from" title="Came From">
        <CompactEmptyState
          icon={<LinkIcon />}
          title="Where visitors come from"
          description="The names of the websites that link here, never the full address."
        />
      </Blank>
    </div>
  );
}

function Blank({ part, title, children }: { part: DashPart; title: string; children: ReactNode }) {
  return (
    <DashCard part={part} tint="brand" className="flex min-h-60 flex-col p-5 @2xl:p-6">
      <CardTitle part={part}>{title}</CardTitle>
      <div className="flex flex-1 items-center justify-center">{children}</div>
    </DashCard>
  );
}

const Waiting = ({ part, className }: { part: DashPart | 'below'; className: string }) => (
  <div
    role="status"
    aria-label="Loading"
    data-dash-waiting={part}
    className={`rounded-2xl bg-slate-200/60 motion-safe:animate-pulse dark:bg-slate-800/60 ${className}`}
  />
);
