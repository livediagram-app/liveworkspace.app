'use client';

// A course's page drawn as Pages draws it (docs/specs/030-knowledgebase/courses.md "Study and Build"): on the
// knowledgebase's ground, no paper, its cover across the top, its icon over the Title, the meta row under it (reading
// time, the trust badge, who made it, its labels) and the writing in the knowledgebase's style, with Pages' own parts:
// the article's schema and stylesheet (app/article-pages.css, articleStyleVars), the cover band and the icon head.
// Read only, and without Pages' right rail. Pages draws the one open tab; a course shows another page beside it, so
// each part here is fed the course's tab rather than the editor's open one. Live: an edit to the page redraws it.
// The sidebar's thumbnail is this same drawing, scaled down.
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { DOMSerializer } from 'prosemirror-model';
import {
  knowledgeArticleStyle,
  pageLabelsOf,
  savedArticleOf,
  type Tab,
} from '@liveknowledge/document';
import { useEditorChrome, useEditorContext } from '@/app/document/[id]/EditorContext';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { articleListMarkers } from '@liveknowledge/document';
import { articleSchema, listAttr, numberAttr } from '@/lib/article/article-schema';
import { blocksToDoc } from '@/lib/article/article-convert';
import { articleStyleVars } from '@/lib/article/article-style-vars';
import { articleFlowClass } from '@/components/canvas/article/read-mode-selection';
import { knowledgeThemeAccent } from '@/lib/knowledge-style/knowledge-accent';
import { useKnowledgeStyle } from '@/lib/knowledge-style/knowledge-style-store';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { pageKnowledgeStore } from '@/lib/knowledge/page-knowledge-store';
import { pageTrust } from '@/lib/knowledge/page-trust';
import { pageWords, readingMinutes } from '@/lib/knowledge/reading-time';
import { useRelativeNow } from '@/lib/relative-time';
import {
  COVER_HEIGHT,
  COVER_HEIGHT_PHONE,
  PAGE_COVER_HEIGHT_VAR,
  PAGE_COVER_LEFT_VAR,
  PAGE_COVER_RIGHT_VAR,
} from '@/lib/page-surface/page-lock';
import type { KnowledgeCaller } from '@/lib/api/knowledge';
import { useReviewEvery } from '@/components/knowledge-settings/useReviewEvery';
import { PageMetaRowView } from '@/components/knowledge/PageMetaRow';
import { useKnowledgePeople } from '@/components/knowledge/usePageKnowledge';
import { PageCoverBandView } from '@/components/page-cover/PageCoverBand';
import { coverOfTab } from '@/components/page-cover/page-cover-state';
import { PageIconHeadView } from '@/components/page-icon/PageIconHead';
import { iconOfTab } from '@/components/page-icon/page-icon-state';
import { labelIdsOfTab } from '@/components/page-labels/page-labels-state';
import { LABEL_PILL, LabelDot } from '@/components/page-labels/LabelPill';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';

/** The live tab for a course step, asked for once if this session hasn't loaded it yet. */
export function useCourseTab(tabId: string): Tab | undefined {
  const { tabs, loadedTabIds, loadAllTabs } = useEditorContext();
  const tab = tabs.find((t) => t.id === tabId);
  const loaded = !!tab && loadedTabIds.has(tabId);
  useEffect(() => {
    if (tab && !loaded) void loadAllTabs([tabId]);
  }, [tab, loaded, loadAllTabs, tabId]);
  return loaded ? tab : undefined;
}

// The writing's column: as wide as Pages' reading column at most, with its margins.
const COLUMN = 'mx-auto w-full max-w-[52rem] px-6 sm:px-12';
const serializer = DOMSerializer.fromSchema(articleSchema);

function slotHost(name: string): HTMLElement {
  const h = document.createElement('div');
  h.dataset.pageSlot = name;
  h.className = `article-page-slot article-page-slot-${name}`;
  return h;
}

/** The writing in the knowledgebase's style, with room for the icon over its Title and the meta row under it. */
function PageWriting({ tab, head, meta }: { tab: Tab; head: ReactNode; meta: ReactNode }) {
  const documentId = useEditorChrome((s) => s.documentId);
  const knowledgeStyle = useKnowledgeStyle(documentId ?? '');
  const { appearance } = useAppearance();
  const dark = appearance === 'dark';
  const blocks = savedArticleOf(tab)?.blocks;
  const { vars, rules } = useMemo(
    () =>
      articleStyleVars(
        knowledgeArticleStyle(knowledgeStyle),
        knowledgeThemeAccent(knowledgeStyle.theme),
        // Pages' ground: no paper, the canvas's slate in the dark and white in the light (ArticleFlows' inkOf).
        { tone: dark ? '#0f172a' : '#ffffff', dark },
      ),
    [knowledgeStyle, dark],
  );
  const ref = useRef<HTMLDivElement>(null);
  // The page slots' hosts (page-slots-plugin.ts), made once and placed over and under the Title as the editor does.
  const [hosts] = useState(() =>
    typeof document === 'undefined' ? null : { head: slotHost('head'), meta: slotHost('meta') },
  );
  // The writing as the article's own schema draws it, rebuilt when the saved blocks change.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !hosts) return;
    const doc = blocksToDoc(blocks ?? []);
    el.replaceChildren(serializer.serializeFragment(doc.content));
    // A list item's marker (•, 1., a.) is a decoration in the editor (article-plugins.ts), not in the schema's DOM:
    // set here from the same rule, so lists read as Pages draws them.
    const listed: {
      id: string;
      type: string;
      list?: 'bullet' | 'numbered' | 'todo';
      level?: number;
    }[] = [];
    doc.forEach((node) =>
      listed.push(
        node.type === articleSchema.nodes.list_item
          ? {
              id: node.attrs.id as string,
              type: 'list',
              list: listAttr(node.attrs),
              level: numberAttr(node.attrs, 'level'),
            }
          : { id: node.attrs.id as string, type: node.type.name },
      ),
    );
    for (const [id, marker] of articleListMarkers(listed))
      el.querySelector(`[data-block-id="${CSS.escape(id)}"]`)?.setAttribute('data-marker', marker);
    const first = el.firstElementChild;
    if (first && doc.firstChild?.attrs.style === 'title') {
      el.insertBefore(hosts.head, first);
      first.after(hosts.meta);
    } else {
      el.prepend(hosts.head, hosts.meta);
    }
  }, [blocks, hosts]);
  return (
    <>
      <div
        ref={ref}
        className={`${articleFlowClass(false)} relative! pb-10`}
        data-readonly=""
        aria-readonly="true"
        data-continuous=""
        data-rules={rules}
        style={vars}
      />
      {hosts ? createPortal(head, hosts.head) : null}
      {hosts ? createPortal(meta, hosts.meta) : null}
    </>
  );
}

/** The page's meta row as Pages draws it to a reader: no Add Cover, Verify or Edit Labels. */
function CourseMetaRow({ tab, who }: { tab: Tab; who: KnowledgeCaller | null }) {
  const documentId = useEditorChrome((s) => s.documentId);
  const now = useRelativeNow();
  const every = useReviewEvery(documentId);
  const { nameOf } = useKnowledgePeople();
  const at = useSyncExternalStore(
    pageKnowledgeStore.subscribe,
    pageKnowledgeStore.version,
    pageKnowledgeStore.version,
  );
  // Who made it and who changed it: the page's health, read once (not counted as a read of the page).
  useEffect(() => {
    if (documentId && who) void pageKnowledgeStore.load(who, documentId, tab.id);
  }, [who, documentId, tab.id]);
  const fields = pageKnowledgeStore.fieldsOf({ id: tab.id, knowledge: tab.knowledge }, at);
  const trust = useMemo(() => pageTrust(fields, every, now), [fields, every, now]);
  const health = documentId ? pageKnowledgeStore.healthOf(documentId, tab.id, at) : undefined;
  const blocks = savedArticleOf(tab)?.blocks;
  const minutes = blocks ? readingMinutes(pageWords(blocks)) : 0;
  const read = () => knowledgeSettingsStore.labelsOf(documentId);
  const all = useSyncExternalStore(knowledgeSettingsStore.subscribe, read, read);
  const labels = useMemo(() => pageLabelsOf(labelIdsOfTab(tab), all), [tab, all]);
  return (
    <PageMetaRowView
      minutes={minutes}
      trust={trust}
      now={now}
      verifiedBy={nameOf(trust.fields.verifiedBy)}
      changedSinceVerified={health?.knowledge.changedSinceVerified === true}
      {...(health && (health.created || health.updated)
        ? {
            makers: {
              ...(health.created ? { created: health.created } : {}),
              ...(health.updated ? { updated: health.updated } : {}),
            },
          }
        : {})}
      nameOf={nameOf}
      labels={
        labels.length > 0 ? (
          <span data-page-labels="" className="inline-flex flex-wrap items-center gap-1.5">
            <span className="sr-only">Labels:</span>
            {labels.map((label) => (
              <span key={label.id} data-page-label={label.id} className={LABEL_PILL}>
                <LabelDot colour={label.colour} />
                <span className="min-w-0 truncate">{label.name}</span>
              </span>
            ))}
          </span>
        ) : undefined
      }
    />
  );
}

/** The page: its cover, then the column of writing with its icon and meta row. */
function CoursePage({ tab, who }: { tab: Tab; who: KnowledgeCaller | null }) {
  const cover = coverOfTab(tab);
  const icon = iconOfTab(tab);
  const phone = useIsMobileViewport();
  const coverHeight = cover ? (phone ? COVER_HEIGHT_PHONE : COVER_HEIGHT) : 0;
  const band = {
    [PAGE_COVER_LEFT_VAR]: '0px',
    [PAGE_COVER_RIGHT_VAR]: '0px',
    [PAGE_COVER_HEIGHT_VAR]: `${coverHeight}px`,
  } as CSSProperties;
  return (
    <div className="relative" style={band}>
      {cover ? <PageCoverBandView cover={cover} editable={false} /> : null}
      <div className={COLUMN} style={{ paddingTop: coverHeight + 48 }}>
        <PageWriting
          tab={tab}
          head={icon ? <PageIconHeadView icon={icon} editable={false} /> : null}
          meta={<CourseMetaRow tab={tab} who={who} />}
        />
      </div>
    </div>
  );
}

/** A page's shape while it loads: a title, a meta row and lines, where they will be. */
function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy aria-label={label} className={`${COLUMN} pt-12`}>
      <div className="h-9 w-2/3 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
      <div className="mt-4 h-4 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
      <div className="mt-8 flex flex-col gap-3">
        {[92, 80, 88, 64, 76].map((w) => (
          <span
            key={w}
            className="h-3.5 animate-pulse rounded bg-slate-100 dark:bg-slate-800"
            style={{ width: `${w}%` }}
          />
        ))}
      </div>
    </div>
  );
}

/** The step's page, in the middle pane. */
export function CoursePageReader({
  tabId,
  title,
  who = null,
}: {
  tabId: string;
  title: string;
  who?: KnowledgeCaller | null;
}) {
  const tab = useCourseTab(tabId);
  if (!tab) return <PageSkeleton label={title} />;
  return (
    <article aria-label={title}>
      <CoursePage tab={tab} who={who} />
    </article>
  );
}

// The thumbnail draws the page at this width, then scales it to the card.
const THUMB_DRAWN_PX = 760;

/** The page's top, small, for the sidebar's list: the same drawing as the reader, scaled to fit, inert. */
export function CoursePageThumb({ tabId }: { tabId: string }) {
  const tab = useCourseTab(tabId);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / THUMB_DRAWN_PX);
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      aria-hidden
      inert
      className="pointer-events-none relative h-full w-full overflow-hidden bg-white dark:bg-slate-900"
    >
      {tab && scale > 0 ? (
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width: THUMB_DRAWN_PX, transform: `scale(${scale})` }}
        >
          <CoursePage tab={tab} who={null} />
        </div>
      ) : (
        <div className="h-full w-full animate-pulse bg-slate-100 dark:bg-slate-800" />
      )}
    </div>
  );
}
