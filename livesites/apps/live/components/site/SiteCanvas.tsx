'use client';
// The site on the canvas (docs/specs/004-interface-design/site-editor.md "The canvas"): the current page in ONE frame,
// at the width of the device the toolbar's selector shows (device-preview.md), its height marked as the fold, a live
// render in the canvas's world so pan, zoom and Fit work as on every tab. A press selects, one level in at a time
// (press-depth.ts); a double press types into words. The selected section's toolbar and the Add Section line sit over
// the frame, drawn at screen size whatever the zoom. A change of device keeps the selected section in view, or frames the page afresh.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  googleFontsHref,
  isChromeSlot,
  pageSections,
  sectionRoot,
  sectionsOf,
  setNodeProps,
  themeFonts,
  type Breakpoint,
  type Site,
  type SiteNode,
} from '@livesites/design/site';
import { renderEditorPage, type ConnectedReads } from './site-render-cache';
import { useConnectedReads } from './connected/useConnectedReads';
import type { UpdatedSection } from './connected/live-badge';
import { useChangedSourcesToPublish } from '../publish/usePublishStatus';
import { usePublishState } from '../publish/publish-store';
import { useTimedMarks } from '../timed/timed-marks';
import { openTimed } from '../timed/timed-store';
import { SiteFrame, loadSiteFonts, type FramePick } from './SiteFrame';
import { setSiteEditor, siteEditorState, useSiteEditor } from './site-editor-store';
import { useSite } from './useSite';
import { SectionToolbar } from './SectionToolbar';
import { ItemControls } from './items/ItemControls';
import { AddSectionLine } from './AddSectionLine';
import { DropMarker, dropPlace, dropWords, type DropPlace } from './DropMarker';
import { addLineFits } from './add-line';
import { useSectionActions } from './useSectionActions';
import { VARIANT_DRAG_TYPE } from './library/library-model';
import { SectionThreadPins } from './comments/SectionThreadPins';
import { useSectionThreads } from './comments/useSectionThreads';
import type { SectionThreadHost } from '@livesites/design/site';
import { LABEL_BAND } from './device/device-hold';
import { setHold } from './device/hold-store';
import { OverPage } from './device/OverPage';
import { PAGE_FOOT } from './page-foot';
import { PageLine } from './device/PageLine';
import { pressInCorner } from './device/corner-press';
import { shownBody } from './device/shown-body';
import { SLIM_RING, SlimRing } from './device/SlimRing';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { FRAME_LABEL } from './site-frame';
import { frameDeviceLabel, frameSize } from './devices';
import { useSiteView } from './site-view';
import { loadFade } from './chrome/load-fade';
import { useFontsSettled } from './site-fonts-settled';
import { EmptyPageCard, emptySlotHeight, pageIsEmpty, withEmptySlot } from './EmptyPageCard';
import { useConceptDrawer } from '@/lib/concept-drawer';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { pressNode, pressTarget } from './press-depth';
import { sayEditLeft } from '@liveworkspace/workbench/lib/away-edits';
import { useToast } from '@/hooks/ui/useToast';
import type { TypingEnd } from './typing/typing-session';
import { holdKeys } from './typing/hold-keys';

/** World layout: a label band above the frame (LABEL_BAND), room under it to scroll past the page's end. */
export { LABEL_BAND, PAGE_FOOT };
/** The longest the frame waits unseen for the opening Fit, ms. */
export const PLACE_WAIT_MS = 1000;

/** Said when words typed here went over someone else's change to the same words. */
export const OVER_THEIRS_NOTICE =
  'Someone else changed these words too. Yours are kept, and Undo brings theirs back.';

const TEXT_NODES = new Set(['text', 'button', 'link']);

type Hover = { frame: Breakpoint; pageId: string; sectionId: string; box: FramePick['box'] } | null;

/** `over` is the layer above the device, where the page's pins, controls and toolbars go; without one (a canvas drawn
 *  on its own) they stand straight on the page. */
export function SiteCanvas({ zoom, over = null }: { zoom: number; over?: HTMLElement | null }) {
  const { site, canEdit, commit } = useSite();
  const compare = useSiteEditor((s) => s.compare);
  const shown = compare ?? site;
  if (!shown) return null;
  return (
    <SitePageCanvas
      site={shown}
      zoom={zoom}
      over={over}
      canEdit={canEdit && !compare}
      commit={commit}
    />
  );
}

function SitePageCanvas({
  site,
  zoom,
  over,
  canEdit,
  commit,
}: {
  site: Site;
  zoom: number;
  over: HTMLElement | null;
  canEdit: boolean;
  commit: (fn: (s: Site) => Site) => void;
}) {
  const breakpoint = useSiteEditor((s) => s.breakpoint);
  const device = useSiteEditor((s) => s.frame);
  const size = frameSize(device);
  const deviceName = frameDeviceLabel(device);
  const selection = useSiteEditor((s) => s.selection);
  const editing = useSiteEditor((s) => s.editing);
  const currentPage = useSiteEditor((s) => s.pageId);
  const placed = useSiteEditor((s) => s.placed);
  // Shown however the opening Fit fares: a frame that found nothing to fit (no row yet) still shows in a moment.
  useEffect(() => {
    if (placed) return;
    const late = window.setTimeout(() => setSiteEditor({ placed: true }), PLACE_WAIT_MS);
    return () => window.clearTimeout(late);
  }, [placed]);
  const [hover, setHover] = useState<Hover>(null);
  // The hovered section's box was measured before a change (a swapped layout, a moved section, another breakpoint): it
  // no longer says where the section ends, so the Add Section line goes until the pointer moves again.
  const [hoverKey, setHoverKey] = useState({ sections: site.sections, breakpoint });
  if (hoverKey.sections !== site.sections || hoverKey.breakpoint !== breakpoint) {
    setHoverKey({ sections: site.sections, breakpoint });
    if (hover) setHover(null);
  }
  const actions = useSectionActions();
  const toast = useToast();
  const connected = useConnectedReads(site);
  const threads = useSectionThreads();
  const commenting = useSiteEditor((s) => s.commenting);
  const canComment = threads.canComment;
  const view = useSiteView();

  const fontsHref = googleFontsHref(themeFonts(site.theme));
  loadSiteFonts(fontsHref);
  // Shown once placed and drawn in the site's own fonts, so its words never reflow as they arrive.
  const fontsSettled = useFontsSettled(fontsHref);
  const shown = placed && fontsSettled;
  const page = site.pages.find((p) => p.id === currentPage) ?? site.pages[0];
  const pageId = page?.id ?? null;

  // A change of device (site-frame.ts), by any way (a device picked, a turn, Custom's size, 1, 2 or 3): the frame is
  // zoomed to fit its width in the room between the sidebars, never past 100% (a small phone is centred instead), its
  // top at the canvas's top (Thomas, 2026-12-20: "when I change the screen size ... always zoom to width"). Read once
  // the new frame has laid out, so its height is the new width's.
  const sizeKey = `${size.width}x${size.height}`;
  const switched = useRef(sizeKey);
  useLayoutEffect(() => {
    if (switched.current === sizeKey) return;
    switched.current = sizeKey;
    const frame = requestAnimationFrame(() => {
      view.fit(pageId);
      if (typeof performance !== 'undefined') {
        try {
          performance.measure('livesites:switch-frame', 'livesites:switch-frame:start');
        } catch {
          // No start mark (a switch from another tab's store): nothing to measure.
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [sizeKey, pageId, view]);

  const openThread = threads.open;
  const onPick = useCallback(
    (pageId: string, pick: FramePick) => {
      const section = site.sections.find((s) => s.id === pick.sectionId);
      if (!section) return;
      // Comment mode: the press opens the section's thread (section-comments.md "On the canvas").
      if (siteEditorState().commenting) {
        openThread(pick.sectionId, { pageId, frame: pick.breakpoint });
        return;
      }
      // One level in at a time: a section first, then an item, then the part pressed; a double press goes straight to
      // the deepest, so words type in one gesture (site-editor.md "A press goes one level in at a time").
      const selection = pressTarget(
        site,
        siteEditorState().selection,
        pick.sectionId,
        pick.nodeId,
        pick.detail,
      );
      const node = selection.nodeId;
      setSiteEditor({ selection, pageId });
      // Pressed on the dimmed page outside the device: it comes on screen (device-preview.md).
      if (pick.at !== undefined) view.reveal(pick.box, pick.at);
      if (pick.detail >= 2 && node && canEdit) {
        // Words only: a double press on a box selects it.
        const el = findNodeType(site, pick.sectionId, node);
        if (el && TEXT_NODES.has(el))
          setSiteEditor({ editing: { sectionId: pick.sectionId, nodeId: node } });
      }
    },
    [site, canEdit, openThread, view],
  );

  const onMenu = useCallback(
    (pageId: string, pick: FramePick, at: { x: number; y: number }) => {
      if (!site.sections.some((s) => s.id === pick.sectionId)) return;
      setSiteEditor({
        selection: { sectionId: pick.sectionId },
        pageId,
        editing: null,
        menu: { sectionId: pick.sectionId, pageId, frame: pick.breakpoint, ...at },
      });
    },
    [site],
  );

  const onTextEdited = useCallback(
    (sectionId: string, nodeId: string, { text, overTheirs }: TypingEnd) => {
      setSiteEditor({ editing: null });
      if (text === null) return;
      // Words are the page's at every size: they go to the base, never to an override.
      commit((s) => setNodeProps(s, sectionId, nodeId, 'desktop', { text }));
      if (overTheirs) toast.info(OVER_THEIRS_NOTICE);
    },
    [commit, toast],
  );

  const onTypingMoved = useCallback((sectionId: string, nodeId: string) => {
    setSiteEditor({ selection: { sectionId, nodeId }, editing: { sectionId, nodeId } });
  }, []);

  // Someone else took the words off the page (site-editor.md "Typing goes on while others change the page").
  const onTextGone = useCallback(
    (sectionId: string, nodeId: string, end: TypingEnd) => {
      const section = site.sections.find((s) => s.id === sectionId);
      const there = !!section && holdsNode(sectionRoot(site, section), nodeId);
      if (there) onTextEdited(sectionId, nodeId, end);
      else if (end.text !== null) sayEditLeft();
      setSiteEditor({ editing: null, selection: null });
      holdKeys();
    },
    [site, onTextEdited],
  );

  if (!page) return null;
  return (
    // Unseen until the opening Fit has placed it and its fonts have come (site-editor.md "Opening a site moves
    // nothing"), then faded in where it stays: it never shows at the canvas's origin, on the wrong device or in a
    // fallback font for a moment before it jumps to its place.
    <div
      data-site-canvas=""
      data-site-unplaced={shown ? undefined : ''}
      className={`absolute left-0 top-0 ${loadFade(shown)}`}
      style={{ width: size.width }}
    >
      <PageFrame
        site={site}
        connected={connected}
        pageId={page.id}
        frame={breakpoint}
        width={size.width}
        fold={size.height}
        device={deviceName}
        zoom={zoom}
        over={over}
        canEdit={canEdit}
        canComment={canComment}
        canRead={threads.canRead}
        hosts={threads.hosts}
        commenting={commenting}
        onToggleThread={threads.toggle}
        onMenu={onMenu}
        selection={selection}
        editing={editing?.nodeId ?? null}
        hover={hover && hover.pageId === page.id ? hover : null}
        onHover={setHover}
        onPick={onPick}
        onTextEdited={onTextEdited}
        onTextGone={onTextGone}
        onTypingMoved={onTypingMoved}
        onDropVariant={(pageId, variantId, index) => actions.insert(variantId, pageId, index)}
      />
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

const holdsNode = (n: SiteNode, id: string): boolean =>
  n.id === id || (n.children ?? []).some((c) => holdsNode(c, id));

function PageFrame(props: {
  site: Site;
  connected: ConnectedReads;
  pageId: string;
  frame: Breakpoint;
  /** The device's CSS size: the frame's width, and the fold's height. */
  width: number;
  fold: number;
  /** The device's name, for the line over the frame. */
  device: string;
  zoom: number;
  over: HTMLElement | null;
  canEdit: boolean;
  canComment: boolean;
  canRead: boolean;
  hosts: ReadonlyMap<string, SectionThreadHost>;
  commenting: boolean;
  onToggleThread: (sectionId: string, at: { pageId: string; frame: Breakpoint }) => void;
  onMenu: (pageId: string, pick: FramePick, at: { x: number; y: number }) => void;
  selection: { sectionId: string; nodeId?: string } | null;
  editing: string | null;
  hover: Hover;
  onHover: (h: Hover) => void;
  onPick: (pageId: string, pick: FramePick) => void;
  onTextEdited: (sectionId: string, nodeId: string, end: TypingEnd) => void;
  onTextGone: (sectionId: string, nodeId: string, end: TypingEnd) => void;
  onTypingMoved: (sectionId: string, nodeId: string) => void;
  onDropVariant: (pageId: string, variantId: string, index: number) => void;
}) {
  const { site, pageId, frame: bp, zoom, connected } = props;
  // What a press would select, for the hover outline (press-depth.ts).
  const selected = props.selection;
  const hoverNode = useCallback(
    (sectionId: string, nodeId: string | null) => pressNode(site, selected, sectionId, nodeId),
    [site, selected],
  );
  const page = site.pages.find((p) => p.id === pageId)!;
  const scheme = useSiteEditor((s) => s.scheme);
  // Sections whose source changed since the last publish say so on the canvas (connected-content.md "Publishing").
  const changed = useChangedSourcesToPublish();
  // "Built with livesites" ends the page as it will when published: the site's setting once the status is read
  // (a Free owner's is always on), on until then.
  const builtWith = usePublishState((s) => s.status?.badge.shown ?? true);
  // What the site's rules have up: the notice over the page, and a tag on each part they cover (timed-changes.md).
  const timed = useTimedMarks(site);
  const updated = useMemo<UpdatedSection[]>(
    () =>
      changed.flatMap((c) => c.sectionIds.map((sectionId) => ({ sectionId, kind: c.source.kind }))),
    [changed],
  );
  // A Concept Graphic's drawer loads once the site has one; `concepts` in the inputs redraws the page when it is in.
  const concepts = useConceptDrawer(site.sections.some((s) => s.kind === 'concept'));
  const render = useMemo(
    () => readAt(concepts, () => renderEditorPage(site, pageId, connected, scheme)),
    [site, pageId, connected, scheme, concepts],
  );
  // A page with nothing of its own keeps room between its header and footer for its first-section card (an Editor's
  // canvas only): the slot as tall as the card drawn at screen size, with room round it.
  const [emptyCard, setEmptyCard] = useState(320);
  const empty = props.canEdit && !props.commenting && pageIsEmpty(render);
  const drawn = useMemo(
    () => (empty ? withEmptySlot(render, emptySlotHeight(emptyCard, zoom)) : render),
    [empty, render, emptyCard, zoom],
  );
  const own = pageSections(site, pageId);
  // A drop lands among the page's own sections, never around its header or footer (insertSection's index).
  const ownBody = useMemo(() => sectionsOf(site, pageId), [site, pageId]);
  const selectedHere = props.selection
    ? own.some((s) => s.id === props.selection!.sectionId) ||
      isChromeSelected(site, props.selection.sectionId)
    : false;
  // The line over the frame is drawn at screen size whatever the zoom (at most 6x).
  const label = Math.min(1 / zoom, 6);
  const title = page.title || 'Untitled Page';
  const width = props.width;
  // The device round the page (device-preview.md "The device round the page"): held over it by DeviceStage, or the
  // slim ring on a phone's own editor. Custom keeps the plain sheet and its fold.
  const phone = useIsMobileViewport();
  const body = shownBody(useSiteEditor((s) => s.frame));
  const held = phone ? null : body;
  // Under a strip the page's top is square, and meets the strip's foot edge to edge.
  const radii = body?.geometry.radii ?? null;
  const corners = radii && held?.strip ? ([0, 0, radii[2], radii[3]] as const) : radii;
  const sheet = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!el) return;
    const measure = () => setHold({ pageHeight: el.offsetHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  // A card dragged from the category bar over the frame: where it would land.
  const [drop, setDrop] = useState<DropPlace | null>(null);
  return (
    <div data-site-page={pageId} data-site-frame-shown={bp} style={{ paddingBottom: PAGE_FOOT }}>
      <div className="relative" style={{ height: LABEL_BAND }}>
        {/* A held device has its own line, over its body (DeviceStage). */}
        {held ? null : (
          <div
            className="absolute bottom-0 left-0 origin-bottom-left pb-2.5"
            style={{
              transform: `scale(${label})`,
              ...(body ? { bottom: (SLIM_RING - 4) / zoom } : {}),
            }}
          >
            <PageLine pageId={pageId} title={title} device={props.device} />
          </div>
        )}
      </div>
      <div
        className="relative"
        data-site-frame-wrap={bp}
        // Leaving the frame and its Add Section line puts the line away; inside, the pill stays reachable.
        onPointerLeave={() => {
          if (props.hover) props.onHover(null);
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
          if (!drop || drop.index !== at.index || drop.y !== at.y) setDrop(at);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null);
        }}
        // The sheet's own corners are cut away under the body's: a press there is still the page's.
        onPointerDown={(e) => {
          if (corners) pressInCorner(e);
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
          ref={sheet}
          data-site-sheet={corners ? 'device' : 'plain'}
          className={`overflow-hidden ${held ? HELD_SHEET : corners ? '' : PLAIN_SHEET}`}
          style={
            corners
              ? {
                  borderRadius: corners.map((r) => `${r}px`).join(' '),
                  ...(held ? { boxShadow: `0 0 0 ${1 / zoom}px var(--held-edge)` } : {}),
                }
              : undefined
          }
        >
          <SiteFrame
            render={drawn}
            breakpoint={bp}
            width={width}
            updated={updated}
            selectedSection={props.selection?.sectionId ?? null}
            selectedNode={props.selection?.nodeId ?? null}
            editingNode={props.editing}
            interactive
            builtWith={builtWith}
            timed={timed}
            corners={corners}
            minHeight={held?.view}
            onNotice={(rule) => openTimed({ kind: 'card', rule })}
            showHidden
            label={`${title} at ${FRAME_LABEL[bp]} Width${props.device === FRAME_LABEL[bp] ? '' : `, on ${props.device}`}`}
            commenting={props.commenting && props.canComment}
            onPick={(pick) => props.onPick(pageId, pick)}
            pressNode={hoverNode}
            onMenu={(pick, at) => props.onMenu(pageId, pick, at)}
            onHoverSection={(sectionId, box) =>
              props.onHover(sectionId && box ? { frame: bp, pageId, sectionId, box } : null)
            }
            onTextEdited={props.onTextEdited}
            onTextGone={props.onTextGone}
            onTypingMoved={props.onTypingMoved}
          />
        </div>
        {/* The device is the fold: only Custom's plain sheet marks one. */}
        {body ? null : <FoldLine height={props.fold} zoom={zoom} />}
        {phone && body ? <SlimRing body={body} zoom={zoom} /> : null}
        {empty ? (
          <EmptyPageCard
            pageId={pageId}
            zoom={zoom}
            onAdd={(variantId) => props.onDropVariant(pageId, variantId, 0)}
            onHeight={(h) => setEmptyCard((was) => (Math.abs(was - h) < 1 ? was : Math.round(h)))}
          />
        ) : null}
        <OverPage into={props.over} width={width}>
          {props.canRead ? (
            <SectionThreadPins
              site={site}
              pageId={pageId}
              frame={bp}
              frameWidth={width}
              zoom={zoom}
              hosts={props.hosts}
              onToggle={(sectionId) => props.onToggleThread(sectionId, { pageId, frame: bp })}
            />
          ) : null}
          {/* The item's controls before the section's toolbar: placed first, so the toolbar steps round them. */}
          {props.canEdit && !props.commenting && props.selection?.nodeId && selectedHere ? (
            <ItemControls pageId={pageId} frame={bp} zoom={zoom} />
          ) : null}
          {(props.canEdit || props.canComment) &&
          !props.commenting &&
          props.selection &&
          selectedHere ? (
            <SectionToolbar
              sectionId={props.selection.sectionId}
              pageId={pageId}
              zoom={zoom}
              frame={bp}
              over={held ? held.reach.top + held.strip : 0}
            />
          ) : null}
          {drop ? (
            <DropMarker y={drop.y} words={dropWords(ownBody, drop.index)} zoom={zoom} />
          ) : null}
          {props.canEdit && !drop && props.hover && addLineFits(width, zoom) ? (
            <AddSectionLine
              site={site}
              pageId={pageId}
              sectionId={props.hover.sectionId}
              box={props.hover.box}
              zoom={zoom}
            />
          ) : null}
        </OverPage>
      </div>
    </div>
  );
}

/** Custom's sheet: small corners, its own shadow and a hairline. A device's body has all three. */
const PLAIN_SHEET =
  'rounded-[3px] shadow-[0_1px_3px_rgb(15_23_42/0.12),0_12px_32px_rgb(15_23_42/0.10)] ring-1 ring-slate-900/5 dark:shadow-[0_1px_3px_rgb(0_0_0/0.4),0_12px_32px_rgb(0_0_0/0.35)] dark:ring-white/10';

/** The page a device is held over: a hairline just outside it, one screen px at any zoom, which the dimming leaves
 *  alone, so a white page still reads as one sheet behind the body. */
const HELD_SHEET = '[--held-edge:rgb(15_23_42/0.14)] dark:[--held-edge:rgb(255_255_255/0.16)]';

/** The device's height on the frame (device-preview.md "The frame"): what a visitor sees before scrolling. A quiet
 *  dashed line, its number just inside the frame's right edge at screen size (outside it, Fit's margin beside an open
 *  right panel is too narrow and the panel cut it off); clipped away on a page shorter than the device. */
function FoldLine({ height, zoom }: { height: number; zoom: number }) {
  // Screen px are `screen` world px.
  const screen = Math.min(1 / zoom, 6);
  return (
    <div
      aria-hidden
      data-site-fold={height}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="absolute inset-x-0 border-dashed border-brand-500/60 dark:border-brand-300/50"
        style={{ top: height, borderTopWidth: screen }}
      />
      <span
        className="absolute rounded bg-brand-50 px-1 text-[10px] font-semibold tabular-nums leading-4 text-brand-700 dark:bg-brand-950 dark:text-brand-200"
        style={{
          top: height,
          right: 6 * screen,
          transform: `translateY(-50%) scale(${screen})`,
          transformOrigin: 'right center',
        }}
      >
        {height}
      </span>
    </div>
  );
}

function isChromeSelected(site: Site, sectionId: string): boolean {
  const s = site.sections.find((x) => x.id === sectionId);
  return !!s && isChromeSlot(s.pageId);
}
