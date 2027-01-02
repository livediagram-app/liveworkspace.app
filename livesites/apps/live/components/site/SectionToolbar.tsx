'use client';
// The selected section's toolbar (docs/specs/004-interface-design/site-editor.md "Sections"): Move Up, Move Down,
// Duplicate, Swap Layout, Save as Component and Delete, at the section's top-right corner in the frame it was picked
// in, drawn at screen size whatever the zoom, and never over the page's content (./toolbar-place.ts: above the section
// when that covers nothing, else inside its top, below it or inside its foot). A site's header and footer offer Swap
// Layout alone: there is one of each. A connected section offers Edit in its app, Refresh, Change Source and
// Disconnect in place of Swap Layout and Save as Component (docs/specs/050-connected-content/connected-content.md
// "On the canvas").
import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCopy,
  lucideExternalLink,
  lucideLayoutTemplate,
  lucideMessageCircle,
  lucidePuzzle,
  lucideRefreshCw,
  lucideReplace,
  lucideTrash2,
  lucideUnlink,
} from '@liveworkspace/icons/lucide';
import { CountBadge, lucideGlyph } from '@livesites/ui';
import {
  TOOLBAR_CARD,
  TOOLBAR_DIVIDER,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import {
  CONNECTED_KINDS,
  isChromeSlot,
  isConnectedKind,
  sectionsOf,
  type Breakpoint,
} from '@livesites/design/site';
import { useConnectedActions } from './connected/useConnectedActions';
import { kindLabel, sectionVariant, shownVariant } from '@livesites/templates/site';
import { useSite } from './useSite';
import { ToolButton } from './site-ui';
import { useSectionActions } from './useSectionActions';
import { useSiteEditor } from './site-editor-store';
import { frameOf, type Box } from './frame-geometry';
import { PAGE_LEAVES, placeSectionToolbar } from './toolbar-place';
import { selectedItem } from './items/selected-item';
import { FRAME_MOVED } from './canvas-motion';
import { openCount, useSectionThreads } from './comments/useSectionThreads';

const Up = lucideGlyph(lucideArrowUp, 16);
const Down = lucideGlyph(lucideArrowDown, 16);
const Dup = lucideGlyph(lucideCopy, 16);
const Swap = lucideGlyph(lucideLayoutTemplate, 16);
const Save = lucideGlyph(lucidePuzzle, 16);
const Bin = lucideGlyph(lucideTrash2, 16);
const Open = lucideGlyph(lucideExternalLink, 16);
const Refresh = lucideGlyph(lucideRefreshCw, 16);
const Change = lucideGlyph(lucideReplace, 16);
const Unlink = lucideGlyph(lucideUnlink, 16);
const Bubble = lucideGlyph(lucideMessageCircle, 16);

/** The Comment button's glyph, with the open thread's count on it. */
function CommentGlyph({ count }: { count: number }) {
  return (
    <span className="relative flex">
      <Bubble />
      {count > 0 ? (
        <span aria-hidden className="absolute -right-2 -top-1.5 flex">
          <CountBadge count={count} tone="brand" />
        </span>
      ) : null}
    </span>
  );
}

export function SectionToolbar({
  sectionId,
  pageId,
  zoom,
  frame,
  over = 0,
}: {
  sectionId: string;
  pageId: string;
  zoom: number;
  frame: Breakpoint;
  /** What a held device's body takes above the page, in frame px: over the page's very top, the toolbar clears it. */
  over?: number;
}) {
  const { site, canEdit } = useSite();
  const actions = useSectionActions();
  const threads = useSectionThreads();
  const openThread = useSiteEditor((s) => s.thread);
  const editing = useSiteEditor((s) => s.editing);
  const selection = useSiteEditor((s) => s.selection);
  const section = site?.sections.find((s) => s.id === sectionId);
  // A part of an item: the toolbar keeps off the whole item (its controls are round it).
  const nodeId = selectedItem(site, selection)?.id ?? selection?.nodeId ?? null;
  const connected = useConnectedActions(section);
  // Placed after the frame has drawn this render's sections (its layout effect runs first: it is the earlier
  // sibling), and again when the window changes size.
  const box = useRef<HTMLDivElement>(null);
  const [, onResize] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    window.addEventListener('resize', onResize);
    // An entrance or a hover finished moving what it measured (canvas-motion.ts).
    window.addEventListener(FRAME_MOVED, onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener(FRAME_MOVED, onResize);
    };
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const at = placeOf(el, frame, sectionId, pageId, nodeId, zoom, over);
    if (!at) return;
    el.style.top = `${at.top}px`;
    el.style.left = `${at.left}px`;
    el.dataset.place = at.where;
  });
  if (!site || editing || !section) return null;
  const app = isConnectedKind(section.kind) ? CONNECTED_KINDS[section.kind] : null;
  const chrome = isChromeSlot(section.pageId);
  const siblings = chrome ? [] : sectionsOf(site, section.pageId);
  const at = siblings.indexOf(section);
  // The layout drawn, not only the one stored: a sheet stored as Reminders is a List.
  const variant = sectionVariant(shownVariant(section));
  const count = openCount(threads.hosts.get(sectionId));
  const threadOpen = openThread?.sectionId === sectionId;
  // Comments on a section (docs/specs/030-site/section-comments.md "On the canvas"): before an Editor's Delete, its
  // count on the glyph; a Participant's only one, labelled, its count in the label.
  const comment = threads.canComment ? (
    <ToolButton
      label="Comment"
      badge={!canEdit && count > 0 ? count : undefined}
      description="Leave feedback on this section. Everyone on the site sees it here, and anyone you mention in their Inbox."
      icon={<CommentGlyph count={canEdit ? count : 0} />}
      showLabel={!canEdit}
      pressed={threadOpen}
      onClick={() => (threadOpen ? threads.close() : threads.open(sectionId, { pageId, frame }))}
    />
  ) : null;
  return (
    <div
      ref={box}
      data-section-toolbar=""
      className="absolute left-0 top-0 z-10 origin-top-left"
      style={{ transform: `scale(${1 / zoom})` }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2">
        {/* The Phone frame is narrower than the name and the toolbar together: the toolbar alone there. */}
        {frame === 'phone' ? null : (
          <span className="rounded-md bg-cyan-700 px-2 py-1 text-xs font-semibold text-white shadow-sm">
            {kindLabel(section.kind)}
            {variant ? <span className="font-normal text-cyan-50"> · {variant.label}</span> : null}
          </span>
        )}
        <div role="toolbar" aria-label="Section" className={TOOLBAR_CARD}>
          {canEdit ? null : comment}
          {!canEdit || chrome ? null : (
            <>
              <ToolButton
                label="Move Up"
                description="Move the section above the one before it."
                icon={<Up />}
                disabled={at <= 0}
                onClick={() => actions.move(sectionId, -1)}
              />
              <ToolButton
                label="Move Down"
                description="Move the section below the one after it."
                icon={<Down />}
                disabled={at < 0 || at >= siblings.length - 1}
                onClick={() => actions.move(sectionId, 1)}
              />
              <ToolButton
                label="Duplicate"
                description="Add a copy of the section after it."
                icon={<Dup />}
                onClick={() => actions.duplicate(sectionId)}
              />
            </>
          )}
          {!canEdit ? null : app && connected ? (
            <>
              {connected.href ? (
                <ToolButton
                  label={`Edit in ${app}`}
                  description={`Open the source in ${app}, in a new tab. The section shows each change.`}
                  icon={<Open />}
                  onClick={() => window.open(connected.href!, '_blank', 'noopener,noreferrer')}
                />
              ) : null}
              {section.source ? (
                <ToolButton
                  label="Refresh"
                  description="Read the source again now."
                  icon={<Refresh />}
                  onClick={connected.refresh}
                />
              ) : null}
              <ToolButton
                label={section.source ? 'Change Source' : 'Connect Content'}
                description="Choose what this section shows, and how."
                icon={<Change />}
                onClick={connected.change}
              />
              {section.source ? (
                <ToolButton
                  label="Disconnect"
                  description="Take the link off. The section stays, showing nothing until it is connected again."
                  icon={<Unlink />}
                  onClick={connected.disconnect}
                />
              ) : null}
            </>
          ) : (
            <ToolButton
              label="Swap Layout"
              description="Lay the section out as the next design of its kind, keeping its words and pictures."
              icon={<Swap />}
              onClick={() => actions.swap(sectionId)}
            />
          )}
          {!canEdit || chrome ? null : (
            <>
              {app ? null : (
                <ToolButton
                  label="Save as Component"
                  description="Keep the section to use again on other pages. Changing one changes every copy."
                  icon={<Save />}
                  pressed={!!section.componentId}
                  onClick={() => actions.saveAsComponent(sectionId)}
                />
              )}
              {comment ? (
                <>
                  <span className={TOOLBAR_DIVIDER} aria-hidden />
                  {comment}
                </>
              ) : null}
              {/* Delete is always the last button (Thomas, 2026-12-28: "delete should always be the right most
                  element"), past Comment. */}
              <span className={TOOLBAR_DIVIDER} aria-hidden />
              <ToolButton
                label="Delete"
                description="Take the section off the page."
                icon={<Bin />}
                onClick={() => actions.remove(sectionId)}
              />
            </>
          )}
          {/* A header or footer has no Delete: Comment ends its toolbar. */}
          {canEdit && chrome && comment ? (
            <>
              <span className={TOOLBAR_DIVIDER} aria-hidden />
              {comment}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// The editor's floating chrome a toolbar keeps off (as useEdgeAwarePlacement's): the panels, the top-centre toolbar.
const CHROME = '[data-floating-panel], [data-toolbar-obstacle], [data-page-title-bar]';

/** Where the toolbar goes in its frame, in frame px, from the frame's own drawing. */
function placeOf(
  toolbar: HTMLElement,
  frame: Breakpoint,
  sectionId: string,
  pageId: string,
  nodeId: string | null,
  zoom: number,
  over: number,
) {
  const drawn = frameOf(pageId, frame, zoom || 1);
  const section = drawn?.root.querySelector<HTMLElement>(
    `[data-section="${CSS.escape(sectionId)}"]`,
  );
  if (!drawn || !section) return null;
  const { host, root, toFrame, scale } = drawn;
  const top = host.getBoundingClientRect().top;
  const content: Box[] = [];
  for (const el of root.querySelectorAll(PAGE_LEAVES)) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) content.push(toFrame(r));
  }
  const blocked: Box[] = [];
  for (const el of document.querySelectorAll(CHROME)) {
    if (el.contains(toolbar)) continue;
    if (el.checkVisibility?.({ visibilityProperty: true }) === false) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.height) blocked.push(toFrame(r));
  }
  const selected = nodeId
    ? root.querySelector(`[data-node="${CSS.escape(nodeId)}"]:not([data-section])`)
    : null;
  return placeSectionToolbar({
    frameWidth: host.offsetWidth,
    section: toFrame(section.getBoundingClientRect()),
    selected: selected ? toFrame(selected.getBoundingClientRect()) : null,
    size: { width: toolbar.offsetWidth / scale, height: toolbar.offsetHeight / scale },
    content,
    blocked,
    visible: { top: -top / scale, bottom: (window.innerHeight - top) / scale },
    gap: 6 / scale,
    over,
  });
}
