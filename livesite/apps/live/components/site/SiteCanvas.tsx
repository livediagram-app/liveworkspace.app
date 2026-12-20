'use client';
// The site on the canvas (docs/specs/004-interface-design/site-editor.md "The canvas"): every page as a row of frames,
// Desktop 1280, Tablet 834 (hidden or shown) and Phone 402, each a live render of the same page, in the canvas's world
// so pan, zoom and Fit work as they do on every other tab. A press in any frame selects in all of them and aims edits
// at that frame's breakpoint; a double press types into words. The selected section's toolbar and the Add Section
// line sit over the frame the selection was made in, drawn at screen size whatever the zoom.
import { useCallback, useMemo, useState } from 'react';
import {
  BREAKPOINT_WIDTHS,
  SITE_FOOTER,
  SITE_HEADER,
  googleFontsHref,
  pageSections,
  sectionsOf,
  setNodeProps,
  themeFonts,
  type Breakpoint,
  type Site,
} from '@livesite/design/site';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { renderEditorPage, type ConnectedReads } from './site-render-cache';
import { useConnectedReads } from './connected/useConnectedReads';
import type { UpdatedSection } from './connected/live-badge';
import { useChangedSourcesToPublish } from '../publish/usePublishStatus';
import { SiteFrame, loadSiteFonts, type FramePick } from './SiteFrame';
import { setSiteEditor, siteEditorState, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';
import { SectionToolbar } from './SectionToolbar';
import { AddSectionLine } from './AddSectionLine';
import { DropMarker, dropPlace, dropWords, type DropPlace } from './DropMarker';
import { addLineFits } from './add-line';
import { useSectionActions } from './useSectionActions';
import { VARIANT_DRAG_TYPE } from './library/library-model';
import { SectionThreadPins } from './comments/SectionThreadPins';
import { useSectionThreads } from './comments/useSectionThreads';
import type { SectionThreadHost } from '@livesite/design/site';

/** World layout: frames 120 apart, page rows 200 apart, a label band above each row. */
export const FRAME_GAP = 120;
export const ROW_GAP = 200;
export const LABEL_BAND = 56;

const TEXT_NODES = new Set(['text', 'button', 'link']);

type Hover = { frame: Breakpoint; pageId: string; sectionId: string; box: FramePick['box'] } | null;

export function framesShown(tablet: boolean, phoneOnly: boolean, active: Breakpoint): Breakpoint[] {
  if (phoneOnly) return [active];
  return tablet ? ['desktop', 'tablet', 'phone'] : ['desktop', 'phone'];
}

export function SiteCanvas({ zoom }: { zoom: number }) {
  const { site, canEdit, commit } = useSite();
  const compare = useSiteEditor((s) => s.compare);
  const shown = compare ?? site;
  if (!shown) return null;
  return <SiteRows site={shown} zoom={zoom} canEdit={canEdit && !compare} commit={commit} />;
}

function SiteRows({
  site,
  zoom,
  canEdit,
  commit,
}: {
  site: Site;
  zoom: number;
  canEdit: boolean;
  commit: (fn: (s: Site) => Site) => void;
}) {
  const phone = useIsMobileViewport();
  const tablet = useSiteEditor((s) => s.tablet);
  const breakpoint = useSiteEditor((s) => s.breakpoint);
  const selection = useSiteEditor((s) => s.selection);
  const editing = useSiteEditor((s) => s.editing);
  const currentPage = useSiteEditor((s) => s.pageId);
  const [hover, setHover] = useState<Hover>(null);
  // The hovered section's box was measured before a change (a swapped layout, a moved section): it no longer says
  // where the section ends, so the Add Section line goes until the pointer moves again.
  const [hoverSections, setHoverSections] = useState(site.sections);
  if (hoverSections !== site.sections) {
    setHoverSections(site.sections);
    if (hover) setHover(null);
  }
  const [pickedFrame, setPickedFrame] = useState<Breakpoint>('desktop');
  const actions = useSectionActions();
  const connected = useConnectedReads(site);
  const threads = useSectionThreads();
  const commenting = useSiteEditor((s) => s.commenting);
  const canComment = threads.canComment;

  loadSiteFonts(googleFontsHref(themeFonts(site.theme)));
  // On a phone one page at a time, the current one; elsewhere every page.
  const pages = phone
    ? site.pages.filter((p) => p.id === (currentPage ?? site.pages[0]?.id))
    : site.pages;
  const frames = framesShown(tablet, phone, breakpoint);

  const openThread = threads.open;
  const onPick = useCallback(
    (pageId: string, pick: FramePick) => {
      setPickedFrame(pick.breakpoint);
      const section = site.sections.find((s) => s.id === pick.sectionId);
      if (!section) return;
      // Comment mode: the press opens the section's thread (section-comments.md "On the canvas").
      if (siteEditorState().commenting) {
        openThread(pick.sectionId, { pageId, frame: pick.breakpoint });
        return;
      }
      const node = pick.nodeId;
      setSiteEditor({
        selection: { sectionId: pick.sectionId, ...(node ? { nodeId: node } : {}) },
        breakpoint: pick.breakpoint,
        pageId,
      });
      if (pick.detail >= 2 && node && canEdit) {
        // Words only: a double press on a box selects it.
        const el = findNodeType(site, pick.sectionId, node);
        if (el && TEXT_NODES.has(el))
          setSiteEditor({ editing: { sectionId: pick.sectionId, nodeId: node } });
      }
    },
    [site, canEdit, openThread],
  );

  const onMenu = useCallback(
    (pageId: string, pick: FramePick, at: { x: number; y: number }) => {
      if (!site.sections.some((s) => s.id === pick.sectionId)) return;
      setPickedFrame(pick.breakpoint);
      setSiteEditor({
        selection: { sectionId: pick.sectionId },
        breakpoint: pick.breakpoint,
        pageId,
        editing: null,
        menu: { sectionId: pick.sectionId, pageId, frame: pick.breakpoint, ...at },
      });
    },
    [site],
  );

  const onTextEdited = useCallback(
    (sectionId: string, nodeId: string, text: string) => {
      setSiteEditor({ editing: null });
      if (!nodeId) return;
      // Words are the page's at every size: they go to the base, never to an override.
      commit((s) => setNodeProps(s, sectionId, nodeId, 'desktop', { text }));
    },
    [commit],
  );

  return (
    <div data-site-canvas="" className="absolute left-0 top-0" style={{ width: rowWidth(frames) }}>
      {pages.map((page) => (
        <PageRow
          key={page.id}
          site={site}
          connected={connected}
          pageId={page.id}
          frames={frames}
          zoom={zoom}
          canEdit={canEdit}
          canComment={canComment}
          canRead={threads.canRead}
          hosts={threads.hosts}
          commenting={commenting}
          onToggleThread={threads.toggle}
          onMenu={onMenu}
          selection={selection}
          editing={editing?.nodeId ?? null}
          pickedFrame={pickedFrame}
          hover={hover && hover.pageId === page.id ? hover : null}
          onHover={setHover}
          onPick={onPick}
          onTextEdited={onTextEdited}
          onDropVariant={(pageId, variantId, index) => actions.insert(variantId, pageId, index)}
          current={page.id === (currentPage ?? site.pages[0]?.id)}
        />
      ))}
    </div>
  );
}

function findNodeType(site: Site, sectionId: string, nodeId: string): string | null {
  const s = site.sections.find((x) => x.id === sectionId);
  if (!s) return null;
  const stack = [s.root];
  while (stack.length) {
    const n = stack.pop()!;
    if (n.id === nodeId) return n.type;
    stack.push(...(n.children ?? []));
  }
  return null;
}

export function rowWidth(frames: Breakpoint[]): number {
  return frames.reduce((w, f, i) => w + BREAKPOINT_WIDTHS[f] + (i ? FRAME_GAP : 0), 0);
}

const FRAME_LABEL: Record<Breakpoint, string> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};

function PageRow(props: {
  site: Site;
  connected: ConnectedReads;
  pageId: string;
  frames: Breakpoint[];
  zoom: number;
  canEdit: boolean;
  canComment: boolean;
  canRead: boolean;
  hosts: ReadonlyMap<string, SectionThreadHost>;
  commenting: boolean;
  onToggleThread: (sectionId: string, at: { pageId: string; frame: Breakpoint }) => void;
  onMenu: (pageId: string, pick: FramePick, at: { x: number; y: number }) => void;
  selection: { sectionId: string; nodeId?: string } | null;
  editing: string | null;
  pickedFrame: Breakpoint;
  hover: Hover;
  onHover: (h: Hover) => void;
  onPick: (pageId: string, pick: FramePick) => void;
  onTextEdited: (sectionId: string, nodeId: string, text: string) => void;
  onDropVariant: (pageId: string, variantId: string, index: number) => void;
  current: boolean;
}) {
  const { site, pageId, frames, zoom, connected } = props;
  const page = site.pages.find((p) => p.id === pageId)!;
  const scheme = useSiteEditor((s) => s.scheme);
  // Sections whose source changed since the last publish say so on the canvas (connected-content.md "Publishing").
  const changed = useChangedSourcesToPublish();
  const updated = useMemo<UpdatedSection[]>(
    () =>
      changed.flatMap((c) => c.sectionIds.map((sectionId) => ({ sectionId, kind: c.source.kind }))),
    [changed],
  );
  const render = useMemo(
    () => renderEditorPage(site, pageId, connected, scheme),
    [site, pageId, connected, scheme],
  );
  const own = pageSections(site, pageId);
  // A drop lands among the page's own sections, never around its header or footer (insertSection's index).
  const ownBody = useMemo(() => sectionsOf(site, pageId), [site, pageId]);
  const selectedHere = props.selection
    ? own.some((s) => s.id === props.selection!.sectionId)
    : false;
  const label = 1 / zoom;
  // A card dragged from the category bar over one of this page's frames: where it would land.
  const [drop, setDrop] = useState<(DropPlace & { frame: Breakpoint }) | null>(null);
  return (
    <div data-site-page={pageId} style={{ marginBottom: ROW_GAP }}>
      <div
        className="flex items-end gap-3 text-slate-500 dark:text-slate-400"
        style={{ height: LABEL_BAND }}
      >
        <div
          className="flex origin-bottom-left items-baseline gap-2 whitespace-nowrap pb-7"
          style={{ transform: `scale(${Math.min(label, 6)})` }}
        >
          <span
            data-site-page-label={pageId}
            className="text-sm font-semibold text-slate-800 dark:text-slate-100"
          >
            {page.title || 'Untitled Page'}
          </span>
          <span className="font-mono text-xs">{page.route}</span>
        </div>
      </div>
      <div className="flex items-start" style={{ gap: FRAME_GAP }}>
        {frames.map((bp) => (
          <div
            key={bp}
            className="relative"
            data-site-frame-wrap={bp}
            // Leaving the frame and its Add Section line puts the line away; inside, the pill stays reachable.
            onPointerLeave={() => {
              if (props.hover && props.hover.frame === bp) props.onHover(null);
            }}
            onDragOver={(e) => {
              if (!props.canEdit || !e.dataTransfer.types.includes(VARIANT_DRAG_TYPE)) return;
              e.preventDefault();
              const at = dropPlace(
                e.currentTarget,
                ownBody.map((s) => s.id),
                e.clientY,
                zoom,
              );
              if (!drop || drop.frame !== bp || drop.index !== at.index || drop.y !== at.y)
                setDrop({ ...at, frame: bp });
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null);
            }}
            onDrop={(e) => {
              setDrop(null);
              const variant = e.dataTransfer.getData(VARIANT_DRAG_TYPE);
              if (!props.canEdit || !variant) return;
              e.preventDefault();
              props.onDropVariant(
                pageId,
                variant,
                dropPlace(
                  e.currentTarget,
                  ownBody.map((s) => s.id),
                  e.clientY,
                  zoom,
                ).index,
              );
            }}
          >
            <div
              data-site-frame-label={bp}
              className="absolute bottom-full left-0 origin-bottom-left whitespace-nowrap pb-1 text-xs font-medium text-slate-500 dark:text-slate-400"
              style={{ transform: `scale(${Math.min(label, 6)})` }}
            >
              {FRAME_LABEL[bp]} {BREAKPOINT_WIDTHS[bp]}
            </div>
            <div className="overflow-hidden rounded-[3px] shadow-[0_1px_3px_rgb(15_23_42/0.12),0_12px_32px_rgb(15_23_42/0.10)] ring-1 ring-slate-900/5">
              <SiteFrame
                render={render}
                breakpoint={bp}
                width={BREAKPOINT_WIDTHS[bp]}
                updated={updated}
                selectedSection={props.selection?.sectionId ?? null}
                selectedNode={props.selection?.nodeId ?? null}
                editingNode={bp === props.pickedFrame ? props.editing : null}
                interactive
                // A screen reader reads the page once, in the first frame drawn; the others are the same words.
                label={
                  bp === frames[0]
                    ? `${page.title || 'Untitled Page'} at ${FRAME_LABEL[bp]} Width`
                    : undefined
                }
                commenting={props.commenting && props.canComment}
                onPick={(pick) => props.onPick(pageId, pick)}
                onMenu={(pick, at) => props.onMenu(pageId, pick, at)}
                onHoverSection={(sectionId, box) =>
                  props.onHover(sectionId && box ? { frame: bp, pageId, sectionId, box } : null)
                }
                onTextEdited={props.onTextEdited}
              />
            </div>
            {props.canRead ? (
              <SectionThreadPins
                site={site}
                pageId={pageId}
                frame={bp}
                frameWidth={BREAKPOINT_WIDTHS[bp]}
                zoom={zoom}
                hosts={props.hosts}
                onToggle={(sectionId) => props.onToggleThread(sectionId, { pageId, frame: bp })}
              />
            ) : null}
            {(props.canEdit || props.canComment) &&
            !props.commenting &&
            props.selection &&
            bp === props.pickedFrame &&
            (selectedHere ||
              (props.current && isChromeSelected(site, props.selection.sectionId))) ? (
              <SectionToolbar
                sectionId={props.selection.sectionId}
                pageId={pageId}
                zoom={zoom}
                frame={bp}
              />
            ) : null}
            {drop && drop.frame === bp ? (
              <DropMarker y={drop.y} words={dropWords(ownBody, drop.index)} zoom={zoom} />
            ) : null}
            {props.canEdit &&
            !drop &&
            props.hover &&
            props.hover.frame === bp &&
            addLineFits(BREAKPOINT_WIDTHS[bp], zoom) ? (
              <AddSectionLine
                site={site}
                pageId={pageId}
                sectionId={props.hover.sectionId}
                box={props.hover.box}
                zoom={zoom}
              />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function isChromeSelected(site: Site, sectionId: string): boolean {
  const s = site.sections.find((x) => x.id === sectionId);
  return !!s && (s.pageId === SITE_HEADER || s.pageId === SITE_FOOTER);
}
