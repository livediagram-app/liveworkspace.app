'use client';
// One page drawn at one breakpoint (docs/specs/004-interface-design/site-editor.md "The canvas"): the site's own HTML
// and CSS in a shadow root, so the editor's styles never reach the site and the site's never reach the editor, at the
// breakpoint's width, its height the page's own. Sections are patched one by one: an edit replaces only the section
// it changed. The selection and the hover are outlines drawn by a rule of their own, so moving them renders nothing.
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { isComposingKey } from '@liveworkspace/ui';
import { useLongPress } from '@liveworkspace/workbench/hooks/ui/useLongPress';
import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import { builtMarkup, setHtml, useAppearance } from '@livesites/ui';
import { BUILT_WITH_CSS, builtWithHtml, builtWithMarkDataCss } from '@livesites/site-build';
import type { EditorPageRender } from './site-render-cache';
import { liveBadgeCss, updatedBadgeCss, type UpdatedSection } from './connected/live-badge';
import { hiddenSections, hiddenSectionsCss, syncHiddenTags } from './hidden-sections';
import { useSectionTags } from '@/components/shortcuts/section-tags';
import { deferPictures, fillPictures, leaveOutBroken } from './pictures/site-pictures';
import { selectForTyping } from './text-caret';
import { keepsLines, readWords, tidyWords } from './typed-words';
import { onHeaderMenu } from './add-line';
import { noticeElement, noticeRuleAt, timedCss, type TimedMarks } from '../timed/timed-marks';
import {
  canvasMotion,
  watchFrameMoves,
  type CanvasMotion,
  type DrawnSection,
} from './canvas-motion';
import { HOVER_TRANSITION, STILL_CLASS, type Breakpoint } from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';

export type FramePick = {
  sectionId: string;
  nodeId: string | null;
  breakpoint: Breakpoint;
  /** The picked element's box in the frame, in frame pixels. */
  box: { top: number; left: number; width: number; height: number };
  detail: number;
  shift: boolean;
};

type Props = {
  render: EditorPageRender;
  breakpoint: Breakpoint;
  width: number;
  selectedSection: string | null;
  selectedNode: string | null;
  editingNode: string | null;
  interactive: boolean;
  onPick: (pick: FramePick) => void;
  onHoverSection?: (sectionId: string | null, box: FramePick['box'] | null) => void;
  /** The words typed into a node, when its editing ends. */
  onTextEdited?: (sectionId: string, nodeId: string, text: string) => void;
  /** Connected sections whose source changed since the last publish: each says so under its Live badge. */
  updated?: readonly UpdatedSection[];
  /** The frame's name for a screen reader; a frame without one is hidden from it (a second drawing of the page). */
  label?: string;
  /** Comment mode is on (docs/specs/030-site/section-comments.md): a press opens a thread, under a comment cursor. */
  commenting?: boolean;
  /** What a press at a node (or a section's own space, null) would select, for the hover outline: the node, or null
   *  for the section (press-depth.ts). Without it the hover outlines the node under the pointer. */
  pressNode?: (sectionId: string, nodeId: string | null) => string | null;
  /** A right-click on a section, or a long press on a touch screen: the section menu, at a screen point. */
  onMenu?: (pick: FramePick, at: { x: number; y: number }) => void;
  /** End the page with "Built with livesites", as the published page does (section-library.md "Footer"):
   *  the editor's canvas passes the site's setting, so what the editor shows is what visitors get. */
  builtWith?: boolean;
  /** What the site's rules have up (timed-changes.md "What people see"): the notice, drawn first and never typed in,
   *  and the parts they cover, each with a tag. The editor's canvas alone. */
  timed?: TimedMarks | null;
  /** The notice was pressed. */
  onNotice?: (rule: string) => void;
  /** Draw a section its Visibility switch hides here faded, with a Hidden tag, rather than leave it out (the editor's
   *  canvas alone, site-editor.md "Visibility"). */
  showHidden?: boolean;
};

/** A drawn page's links, buttons and fields take no Tab stop: Tab moves through the editor, not through every link
 *  of every frame of every page (the canvas is picked with the pointer, and the Design panel by keyboard). */
/** How long the selection and hover outlines take to fade in and out. */
const SELECT_FADE_MS = 160;
const OUTLINE = `outline-color ${SELECT_FADE_MS}ms ease-out`;
// The theme's own transitions for a button and a logo (render-css.ts, render-logo.ts), then a node's own hover's.
const OWN_TRANSITIONS = [
  `.ls-btn[data-node]{transition:${OUTLINE},transform var(--ls-hover) var(--ls-ease),background-color var(--ls-hover),color var(--ls-hover),border-color var(--ls-hover)}`,
  `.ls-lgo[data-node]{transition:${OUTLINE},opacity var(--ls-hover,200ms) var(--ls-ease,ease-out),filter var(--ls-hover,200ms) var(--ls-ease,ease-out)}`,
  `[data-node][data-hover]{transition:${OUTLINE},${HOVER_TRANSITION}}`,
].join('');

/** The editor's own Reduce Motion (STILL_CLASS on the root), which the site's media queries cannot see: hovers and the
 *  button lift do not move (Glow still lights), moving fills hold, and a marquee stands still and unrepeated, as at
 *  rest. Under every node's own rule (`:where`), so a node's own turn or scale stays; a moving design's drawings are
 *  gated in its own rules (site-designs.ts). */
const STILL_CSS = [
  `:where(.${STILL_CLASS} :is([data-hover],.ls-btn):hover){translate:none;scale:none;transform:none}`,
  `:where(.${STILL_CLASS} :is(.ls-sec,.ls-stack)){--ls-fill-anim:none!important}`,
  `:where(.${STILL_CLASS} .ls-mq){-webkit-mask-image:none;mask-image:none}`,
  `:where(.${STILL_CLASS} .ls-mq>.ls-mq-run){flex:1 1 auto;flex-wrap:wrap;justify-content:center;min-width:0;animation:none}`,
  `:where(.${STILL_CLASS} .ls-mq>.ls-mq-run+.ls-mq-run){display:none}`,
].join('\n');

/** Words being typed can be selected (Mod+A, a drag, Shift and an arrow): the canvas round the frame lets nothing be. */
const TYPING_CSS = '[contenteditable]{-webkit-user-select:text;user-select:text}';

/** Marks the frame's root still under the editor's own Reduce Motion (STILL_CSS, site-designs.ts). */
function markStill(mount: Element, reduced: boolean): void {
  mount.firstElementChild?.classList.toggle(STILL_CLASS, reduced);
}

// Over everything a section draws, its own positioned and raised parts included.
const RING_Z = 2147483000;

/** How long a moved section takes to slide to its new place. */
const SECTION_MOVE_MS = 320;

function quietFocus(el: Element): void {
  for (const f of el.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]'))
    f.setAttribute('tabindex', '-1');
}

const SELECTION = '#0891b2';

/** Two presses this close in time and place are a double press (the usual double-click's). */
const DOUBLE_PRESS_MS = 500;
const DOUBLE_PRESS_PX = 4;

type PressTarget = Pick<FramePick, 'sectionId' | 'nodeId' | 'box'>;
const NO_UPDATES: readonly UpdatedSection[] = [];

// Comment mode's pointer: a speech bubble with its tip at the pointer's point.
const COMMENT_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M2 22V11a9 9 0 1 1 9 9H2z" fill="#0e7490" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>',
)}") 2 22, crosshair`;

/** What the pointer is over: the deepest node under it (null on a section's own space) and its section. */
type Pointed = { section: string; node: string | null } | null;

function chromeCss(
  section: string | null,
  node: string | null,
  pointed: Pointed,
  pressNode: ((sectionId: string, nodeId: string | null) => string | null) | undefined,
  commenting = false,
): string {
  // The hover outlines, faintly, what a press would select: the next level in, or a section not yet selected.
  const hover = pointed
    ? pressNode
      ? pressNode(pointed.section, pointed.node)
      : pointed.node
    : null;
  const hoverSection = pointed && !hover && pointed.section !== section ? pointed.section : null;
  const out = [
    ':host{display:block;contain:content}',
    '.ls-site a,.ls-site button,.ls-site summary{cursor:default}',
    '[contenteditable]{outline:2px solid #0891b2!important;outline-offset:2px;cursor:text}',
    // Every section and node carries a clear outline, so selecting, hovering and letting go fade its colour in and out
    // rather than snapping (Thomas, 2026-12-28: "when I select it has a border, can you animate that in and out").
    // A section's ring is a layer laid over it, not its outline: sections are positioned, so the next one painted
    // over an outline's bottom edge and the section's own bands over its top, leaving only the sides.
    `[data-section]::after{content:"";position:absolute;inset:0;z-index:${RING_Z};pointer-events:none;border:2px solid transparent}`,
    '[data-node]{outline:2px solid transparent;outline-offset:1px}',
    // A button's, a logo's and a node's own hover ease too (animation.md "The editor and Preview"): this rule would
    // replace them.
    `@media (prefers-reduced-motion:no-preference){[data-section]::after{transition:border-color ${SELECT_FADE_MS}ms ease-out}[data-node]{transition:${OUTLINE}}${OWN_TRANSITIONS}}`,
    STILL_CSS,
  ];
  if (commenting) out.push(`.ls-site,.ls-site *{cursor:${COMMENT_CURSOR}!important}`);
  if (hover && hover !== node)
    out.push(
      `[data-node="${CSS.escape(hover)}"]{outline:1px solid ${SELECTION}88;outline-offset:-1px}`,
    );
  if (hoverSection && !commenting)
    out.push(`[data-section="${CSS.escape(hoverSection)}"]::after{border-color:${SELECTION}88}`);
  if (section && !node)
    out.push(`[data-section="${CSS.escape(section)}"]::after{border-color:${SELECTION}}`);
  if (node) {
    const sel = `[data-node="${CSS.escape(node)}"]`;
    out.push(`${sel}{outline:2px solid ${SELECTION};outline-offset:1px}`);
    // A running marquee holds still while it or one of its logos is selected, so the toolbar stays on it.
    out.push(`.ls-mq:is(${sel},:has(${sel}))>.ls-mq-run{animation-play-state:paused}`);
  }
  return out.join('\n');
}

const loadedFonts = new Set<string>();
/** The theme's faces, once per set (the same Google Fonts path the editor's own fonts take). */
export function loadSiteFonts(href: string): void {
  if (!href || loadedFonts.has(href) || typeof document === 'undefined') return;
  loadedFonts.add(href);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.siteFonts = '';
  document.head.appendChild(link);
}

function boxOf(el: Element, host: HTMLElement, scale: number): FramePick['box'] {
  const r = el.getBoundingClientRect();
  const h = host.getBoundingClientRect();
  return {
    top: (r.top - h.top) / scale,
    left: (r.left - h.left) / scale,
    width: r.width / scale,
    height: r.height / scale,
  };
}

function SiteFrameImpl(props: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const parts = useRef<{
    shadow: ShadowRoot;
    shared: HTMLStyleElement;
    sections: HTMLStyleElement;
    chrome: HTMLStyleElement;
    badge: HTMLStyleElement;
    hidden: HTMLStyleElement;
    timed: HTMLStyleElement;
    notice: { key: string; el: Element } | null;
    mount: HTMLDivElement;
    /** The "Built with livesites" line, made once and placed after the last section while it is shown. */
    builtWith: Element;
    open: string;
    drawn: Map<string, { html: string; el: Element }>;
    hover: Pointed;
    /** Whether the root was last marked for reduced motion (the editor's own setting can change any time). */
    reduced: boolean;
    /** Its entrances, played as they come into the canvas's view (canvas-motion.ts). */
    motion: CanvasMotion;
  } | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  // A long press on a touch screen opens the section menu, as a right-click does (useLongPress).
  const pressed = useRef<FramePick | null>(null);
  /** Where and when the last double press was, so typing it opens starts on the word under it. */
  const editPress = useRef<{ x: number; y: number; at: number } | null>(null);
  /** The last press: what it picked, where and when. A second press soon after at the same point is a double press of
   *  what the first one picked, even if the page has moved under the pointer since (the first press selects the
   *  section, the Design panel opens and Fit glides the frame), so a double press still reaches what was pressed. */
  const lastPress = useRef<{ target: PressTarget; x: number; y: number; at: number } | null>(null);
  const pressAgain = (x: number, y: number): PressTarget | null => {
    const last = lastPress.current;
    if (!last || Date.now() - last.at > DOUBLE_PRESS_MS) return null;
    return Math.abs(x - last.x) <= DOUBLE_PRESS_PX && Math.abs(y - last.y) <= DOUBLE_PRESS_PX
      ? last.target
      : null;
  };
  // A double press's second press can land off the frame: the first selected the section, and the Design panel it
  // opened now covers the point pressed. That press is still the frame's, a double press of what the first one picked:
  // it is caught before the panel sees it, and so are its release and click, so nothing in the panel is pressed.
  useEffect(() => {
    if (!props.interactive) return;
    let swallowUntil = 0;
    const off = (e: Event) => {
      const host = hostRef.current;
      return !!host && !e.composedPath().includes(host);
    };
    const onDown = (e: PointerEvent) => {
      // Any other press ends the gesture: only its own release and click are caught.
      swallowUntil = 0;
      if (e.button !== 0 || !off(e)) return;
      const again = pressAgain(e.clientX, e.clientY);
      if (!again) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      swallowUntil = Date.now() + DOUBLE_PRESS_MS;
      lastPress.current = { target: again, x: e.clientX, y: e.clientY, at: Date.now() };
      const p = latest.current;
      p.onPick({ ...again, breakpoint: p.breakpoint, detail: 2, shift: e.shiftKey });
    };
    const onRest = (e: Event) => {
      if (Date.now() > swallowUntil || !off(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      // The double click ends the gesture.
      if (e.type === 'dblclick') swallowUntil = 0;
    };
    const rest = ['mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'] as const;
    window.addEventListener('pointerdown', onDown, true);
    for (const type of rest) window.addEventListener(type, onRest, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      for (const type of rest) window.removeEventListener(type, onRest, true);
    };
    // pressAgain reads refs alone, so the first render's is every render's.
  }, [props.interactive]);
  const longPress = useLongPress((x, y) => {
    const pick = pressed.current;
    if (pick) latest.current.onMenu?.(pick, { x, y });
  });

  // The shadow root and its three style sheets, once.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || parts.current) return;
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    const style = () => shadow.appendChild(document.createElement('style'));
    const shared = style();
    const sections = style();
    const chrome = style();
    // A connected section's Live badge, the editor's alone, drawn for the editor's appearance.
    const badge = style();
    // Sections hidden at this breakpoint, faded with their tag (hidden-sections.ts): after the site's own rules.
    const hidden = style();
    // What a rule has up over the page (timed-marks.ts).
    const timed = style();
    // "Built with livesites": the published build's own markup and styles (site-build's built-with.ts).
    style().textContent = `${TYPING_CSS}\n${BUILT_WITH_CSS}\n${builtWithMarkDataCss()}`;
    const holder = document.createElement('div');
    setHtml(holder, builtMarkup(builtWithHtml()));
    const builtWith = holder.firstElementChild ?? holder;
    builtWith.setAttribute('data-built-with', '');
    quietFocus(builtWith);
    const mount = shadow.appendChild(document.createElement('div'));
    parts.current = {
      shadow,
      shared,
      sections,
      chrome,
      badge,
      hidden,
      timed,
      notice: null,
      mount,
      builtWith,
      open: '',
      drawn: new Map(),
      hover: null,
      reduced: false,
      motion: canvasMotion(),
    };
  }, []);

  // Entrances and hovers that finish moving a node: what is measured off the frame measures again.
  useEffect(() => {
    const p = parts.current;
    const host = hostRef.current;
    if (!p || !host) return;
    const stopMoves = watchFrameMoves(p.shadow, host);
    return () => {
      stopMoves();
      p.motion.stop();
    };
  }, []);

  // The page: the root again when the theme's variables changed, else only the sections that changed. The site's own
  // pictures are fetched with the person's token (site-pictures.ts), never asked for bare.
  const { render } = props;
  const ownerId = useOptionalEditorContext()?.selfParticipant?.id ?? null;
  const owner = useRef(ownerId);
  useLayoutEffect(() => {
    owner.current = ownerId;
  }, [ownerId]);
  useLayoutEffect(() => {
    const p = parts.current;
    if (!p) return;
    if (p.shared.textContent !== render.shared) p.shared.textContent = render.shared;
    const css = render.sections.map((s) => s.css).join('\n');
    if (p.sections.textContent !== css) p.sections.textContent = css;
    // What each section was drawn as, kept across a new root, so a redraw carries every node's entrance state.
    const before = new Map(p.drawn);
    if (p.open !== render.open) {
      setHtml(p.mount, builtMarkup(`${render.open}</div>`));
      p.open = render.open;
      p.drawn.clear();
    }
    const root = p.mount.firstElementChild;
    if (!root) return;
    const next = new Map<string, { html: string; el: Element }>();
    const els: Element[] = [];
    const shown: DrawnSection[] = [];
    for (const s of render.sections) {
      const had = p.drawn.get(s.id);
      let el: Element;
      if (had && had.html === s.html) el = had.el;
      else {
        const tmp = document.createElement('div');
        setHtml(tmp, builtMarkup(deferPictures(s.html)));
        el = tmp.firstElementChild ?? tmp;
        fillPictures(el, ownerId);
        leaveOutBroken(el);
        if (had) had.el.replaceWith(el);
      }
      els.push(el);
      next.set(s.id, { html: s.html, el });
      shown.push({ el, was: before.get(s.id)?.el ?? null });
    }
    if (props.builtWith) els.push(p.builtWith);
    p.notice = noticeElement(p.notice, props.timed ?? null);
    if (p.notice) els.unshift(p.notice.el);
    const marked = timedCss(props.timed ?? null);
    if (p.timed.textContent !== marked) p.timed.textContent = marked;
    // A move (the sections kept, in another order) slides them from where they stood to where they go, so a swap
    // reads as one; an edit that only changes a section's height moves nothing.
    const kept = (ids: Iterable<string>) =>
      [...ids].filter((id) => p.drawn.has(id) && next.has(id));
    const reordered =
      props.interactive && kept(p.drawn.keys()).join('\n') !== kept(next.keys()).join('\n');
    const from = new Map<HTMLElement, number>();
    if (reordered && !prefersReducedMotion())
      for (const d of p.drawn.values())
        if (d.el instanceof HTMLElement) from.set(d.el, d.el.offsetTop);
    // In order, moving only what moved; what is left after the last is gone from the page.
    els.forEach((el, i) => {
      if (root.children[i] !== el) root.insertBefore(el, root.children[i] ?? null);
    });
    while (root.children.length > els.length) root.lastElementChild!.remove();
    for (const [el, top] of from) {
      const dy = top - el.offsetTop;
      if (Math.abs(dy) < 1 || !el.isConnected || typeof el.animate !== 'function') continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
        duration: SECTION_MOVE_MS,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
      });
    }
    for (const [id, d] of next) if (p.drawn.get(id)?.el !== d.el) quietFocus(d.el);
    p.drawn = next;
    // Entrances play as they come into view, on the canvas alone and not under reduced motion.
    p.reduced = prefersReducedMotion();
    markStill(p.mount, p.reduced);
    p.motion.sync(root, shown, props.interactive && !p.reduced);
  }, [render, ownerId, props.interactive, props.builtWith, props.timed]);

  const { appearance } = useAppearance();
  useLayoutEffect(() => {
    const p = parts.current;
    if (p)
      p.badge.textContent = `${liveBadgeCss(appearance)}\n${updatedBadgeCss(appearance, props.updated ?? NO_UPDATES)}`;
  }, [appearance, props.updated]);

  // Sections hidden here: faded in their place, with their tag, on the canvas alone.
  const dated = useSectionTags();
  useLayoutEffect(() => {
    const p = parts.current;
    if (!p) return;
    const hidden = props.showHidden ? hiddenSections(render.sections, props.breakpoint) : [];
    const css = props.showHidden ? hiddenSectionsCss(hidden, appearance) : '';
    if (p.hidden.textContent !== css) p.hidden.textContent = css;
    const drawn = [...p.drawn].map(([id, d]) => [id, d.el] as [string, Element]);
    syncHiddenTags(
      drawn,
      new Set(hidden.map((h) => h.id)),
      props.breakpoint,
      !prefersReducedMotion(),
      dated,
    );
  }, [render, appearance, props.breakpoint, props.showHidden, dated]);

  // The selection outline.
  useLayoutEffect(() => {
    const p = parts.current;
    if (!p) return;
    p.reduced = prefersReducedMotion();
    markStill(p.mount, p.reduced);
    p.chrome.textContent = chromeCss(
      props.selectedSection,
      props.selectedNode,
      p.hover,
      latest.current.pressNode,
      props.commenting,
    );
  }, [props.selectedSection, props.selectedNode, props.commenting]);

  // Typing into a node: its element becomes editable until it loses focus; its words are then committed.
  useEffect(() => {
    const p = parts.current;
    const id = props.editingNode;
    if (!p || !id) return;
    const el = p.shadow.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`);
    if (!el) return;
    const section = el.closest('[data-section]')?.getAttribute('data-section');
    // The site's own words as they are drawn, before the browser changes anything: what typing is compared with, and
    // the nodes Escape puts back (a link's logo and a Rise heading's moving words with them).
    const lines = keepsLines(el);
    const before = readWords(el, lines);
    const drawn = el.cloneNode(true);
    const putBack = () => {
      if (readWords(el, lines) === before) return;
      el.replaceChildren(...drawn.childNodes);
      fillPictures(el, owner.current);
    };
    el.contentEditable = 'plaintext-only';
    el.focus();
    // A double press just now starts on the word under it; Enter (no press) on all the words.
    const press = editPress.current;
    editPress.current = null;
    selectForTyping(el, p.shadow, press && Date.now() - press.at < 1000 ? press : null);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.contentEditable = 'false';
      el.removeAttribute('contenteditable');
      const text = tidyWords(readWords(el, lines));
      if (section && text !== tidyWords(before)) latest.current.onTextEdited?.(section, id, text);
      else {
        // Spaces or line breaks typed at the end are not kept, so they don't stay on the page either.
        putBack();
        latest.current.onTextEdited?.(section ?? '', '', '');
      }
    };
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (isComposingKey(e)) return;
      if (e.key === 'Escape') {
        putBack();
        finish();
      } else if (e.key === 'Enter' && !e.shiftKey && el.tagName !== 'P') {
        e.preventDefault();
        finish();
      }
    };
    // The canvas cancels a selection that starts anywhere but in text being typed (useNoCanvasTextSelection), and from
    // outside the shadow root it can't see that this one does. Heard on the root's host: Mod+A's starts there.
    const host = p.shadow.host;
    const onSelectStart = (e: Event) => e.stopPropagation();
    host.addEventListener('selectstart', onSelectStart);
    el.addEventListener('blur', finish);
    el.addEventListener('keydown', onKey);
    return () => {
      host.removeEventListener('selectstart', onSelectStart);
      el.removeEventListener('blur', finish);
      el.removeEventListener('keydown', onKey);
      finish();
    };
  }, [props.editingNode]);

  const scaleOf = () => {
    const host = hostRef.current;
    if (!host) return 1;
    return host.getBoundingClientRect().width / host.offsetWidth || 1;
  };

  const targetOf = (e: { composedPath: () => EventTarget[] }) => {
    let nodeId: string | null = null;
    let sectionEl: Element | null = null;
    let nodeEl: Element | null = null;
    for (const t of e.composedPath()) {
      if (!(t instanceof Element)) continue;
      if (!nodeId && t.hasAttribute('data-node') && !t.hasAttribute('data-section')) {
        nodeId = t.getAttribute('data-node');
        nodeEl = t;
      }
      if (t.hasAttribute('data-section')) {
        sectionEl = t;
        break;
      }
    }
    return { nodeId, nodeEl, sectionEl };
  };

  /** What a press at `e` picks: its section, its node and its box. */
  const pickOf = (
    e: { composedPath: () => EventTarget[]; shiftKey?: boolean },
    detail: number,
  ): FramePick | null => {
    const { nodeId, nodeEl, sectionEl } = targetOf(e);
    const sectionId = sectionEl?.getAttribute('data-section');
    if (!sectionId || !hostRef.current) return null;
    return {
      sectionId,
      nodeId,
      breakpoint: props.breakpoint,
      box: boxOf(nodeEl ?? sectionEl!, hostRef.current, scaleOf()),
      detail,
      shift: e.shiftKey === true,
    };
  };

  return (
    <div
      ref={hostRef}
      data-site-frame={props.breakpoint}
      role={props.label ? 'region' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : true}
      style={{ width: props.width }}
      className="bg-white"
      onContextMenu={(e) => {
        if (!props.interactive || !props.onMenu) return;
        const pick = pickOf(e.nativeEvent, 1);
        if (!pick) return;
        e.preventDefault();
        e.stopPropagation();
        props.onMenu(pick, { x: e.clientX, y: e.clientY });
      }}
      onPointerDown={(e) => {
        if (!props.interactive) return;
        // The frame's own presses: never a canvas pan or marquee.
        e.stopPropagation();
        if (props.editingNode) return;
        const rule = noticeRuleAt(e.nativeEvent);
        if (rule) {
          e.preventDefault();
          props.onNotice?.(rule);
          return;
        }
        if (props.onMenu) {
          pressed.current = pickOf(e.nativeEvent, 1);
          longPress.onPointerDown(e);
        }
        const { nodeId, nodeEl, sectionEl } = targetOf(e.nativeEvent);
        const sectionId = sectionEl?.getAttribute('data-section');
        if (!sectionId || !hostRef.current) return;
        e.preventDefault();
        // The press is kept from moving focus (no text selection, no drag), so a panel or the Pages sidebar that held
        // it would keep the keys: hand them back to the canvas.
        releaseFocus(hostRef.current);
        const again = pressAgain(e.clientX, e.clientY);
        const target = again ?? {
          sectionId,
          nodeId,
          box: boxOf(nodeEl ?? sectionEl!, hostRef.current, scaleOf()),
        };
        lastPress.current = { target, x: e.clientX, y: e.clientY, at: Date.now() };
        const detail = again ? Math.max(2, e.detail) : e.detail;
        if (detail >= 2) editPress.current = { x: e.clientX, y: e.clientY, at: Date.now() };
        props.onPick({ ...target, breakpoint: props.breakpoint, detail, shift: e.shiftKey });
      }}
      onDoubleClick={(e) => {
        if (!props.interactive) return;
        e.stopPropagation();
        const { nodeId, nodeEl, sectionEl } = targetOf(e.nativeEvent);
        const sectionId = sectionEl?.getAttribute('data-section');
        if (!sectionId || !hostRef.current) return;
        editPress.current = { x: e.clientX, y: e.clientY, at: Date.now() };
        // What the gesture's first press picked, when the page moved under the pointer between its presses.
        const target = pressAgain(e.clientX, e.clientY) ?? {
          sectionId,
          nodeId,
          box: boxOf(nodeEl ?? sectionEl!, hostRef.current, scaleOf()),
        };
        props.onPick({ ...target, breakpoint: props.breakpoint, detail: 2, shift: false });
      }}
      onClick={(e) => {
        // Links and buttons in the site never navigate the editor.
        e.preventDefault();
      }}
      onPointerOver={(e) => {
        const p = parts.current;
        if (!p || !props.interactive) return;
        const { nodeId, sectionEl } = targetOf(e.nativeEvent);
        // The editor's own Reduce Motion, turned on or off since: the site stands still at once (or moves again),
        // and nothing waits for an entrance while it is on.
        const reduced = prefersReducedMotion();
        if (reduced !== p.reduced) {
          p.reduced = reduced;
          markStill(p.mount, reduced);
          if (reduced) p.motion.stop();
        }
        const section = sectionEl?.getAttribute('data-section') ?? null;
        if (nodeId !== (p.hover?.node ?? null) || section !== (p.hover?.section ?? null)) {
          p.hover = section ? { section, node: nodeId } : null;
          p.chrome.textContent = chromeCss(
            props.selectedSection,
            props.selectedNode,
            p.hover,
            props.pressNode,
            props.commenting,
          );
        }
        if (props.onHoverSection && hostRef.current) {
          // On a header's dropdown (a page's links under its parent) no section is pointed at: the Add Section line
          // along the header's foot would cross the open menu and cover its links (site-editor.md "Sections").
          const at = onHeaderMenu(e.nativeEvent.composedPath()) ? null : sectionEl;
          const id = at?.getAttribute('data-section') ?? null;
          props.onHoverSection(id, at ? boxOf(at, hostRef.current, scaleOf()) : null);
        }
      }}
      onPointerLeave={() => {
        const p = parts.current;
        if (!p) return;
        p.hover = null;
        p.chrome.textContent = chromeCss(
          props.selectedSection,
          props.selectedNode,
          null,
          props.pressNode,
          props.commenting,
        );
      }}
    />
  );
}

export const SiteFrame = memo(SiteFrameImpl);

/** Blurs whatever outside the frame holds focus (a Pages sidebar row, a panel's field), so the canvas's keys act on
 *  what a press on the frame selects. Words being typed in the frame keep it. */
export function releaseFocus(frame: HTMLElement): void {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body && !frame.contains(active))
    active.blur();
}
