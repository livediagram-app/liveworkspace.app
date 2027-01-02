'use client';

// The Preview's page (docs/specs/004-interface-design/site-editor.md "Preview"): the draft's document in an iframe, so
// the page meets the frame's width as a visitor's window (its breakpoints, its phone menu) and none of the editor's
// styles. Sandboxed with no scripts and no forms: the page runs nothing and sends nothing. The editor listens on its
// document for the presses that matter: a page link opens the page in the preview, a section link scrolls, a link out
// opens a tab of its own, and a form's button says forms are off. An edit redraws it where it was scrolled to. Another
// page plays the site's Page Transition on the frame (page-transition-play.ts): the old page out, the new one in once
// it has loaded.
import { useEffect, useRef, useState } from 'react';
import { builtMarkup, setSrcdoc } from '@livesites/ui';
import { startAnimations, startHeader, type SiteTheme } from '@livesites/design/site';
import { deferPictures, fillPictures, leaveOutBroken } from '../pictures/site-pictures';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { previewLinkAction } from './preview-links';
import { playPageChange, transitionDirection } from '../page-transition-play';
import dynamic from 'next/dynamic';
import { useAppearance } from '@livesites/ui';
import { ScreenStrip } from '../device/ScreenStrip';
import { pageGround } from '../page-ground';
import type { PreviewView } from './preview-device';

const DeviceBody = dynamic(() => import('../device/DeviceBody'), { ssr: false });

/** How long the preview waits after an edit before it redraws, so typing doesn't redraw it on every key. */
const REDRAW_MS = 250;

/** What the frame may do: open links in a tab of their own (out of the sandbox). No scripts, no forms. */
export const PREVIEW_SANDBOX = 'allow-same-origin allow-popups allow-popups-to-escape-sandbox';

type Props = {
  html: string;
  /** The page route shown: a new one scrolls to the top, the same one keeps its place. */
  route: string;
  ownerId: string | null;
  title: string;
  /** The page's size, how small it is drawn to fit, and the body round it (preview-device.ts). */
  view: PreviewView;
  onPage: (route: string) => void;
  onFormTried: () => void;
  /** The site's page transition, and its pages' routes in order (an earlier one comes from the left). */
  transition?: {
    theme: Pick<SiteTheme, 'transition' | 'transitionSpeed'>;
    routes: readonly string[];
  };
};

type Handlers = Pick<Props, 'onPage' | 'onFormTried'>;

/** Wires a freshly loaded preview document's presses. Its listeners go with it when the next document replaces it. */
export function wirePreviewPage(doc: Document, handlers: { current: Handlers }): void {
  doc.addEventListener('click', (e) => {
    // The target is the frame's own node, from another window, so `instanceof Element` never holds: test for closest.
    const target = e.target as Element | null;
    if (!target || typeof target.closest !== 'function') return;
    const submit = target.closest('button[type="submit"],input[type="submit"]');
    if (submit?.closest('form')) {
      e.preventDefault();
      handlers.current.onFormTried();
      return;
    }
    const a = target.closest('a[href]');
    if (!a) return;
    // A modified press (a new tab, a new window) is the browser's, as on the published site.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const action = previewLinkAction(a.getAttribute('href'));
    e.preventDefault();
    if (!action) return;
    if (action.kind === 'page') handlers.current.onPage(action.route);
    else if (action.kind === 'section') {
      for (const menu of doc.querySelectorAll('details.ls-menu[open]'))
        menu.removeAttribute('open');
      doc
        .getElementById(action.id)
        ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    } else window.open(action.href, '_blank', 'noopener,noreferrer');
  });
  // Enter in a field submits through the form's button's click (handled above); this catches any other submit.
  doc.addEventListener(
    'submit',
    (e) => {
      e.preventDefault();
      handlers.current.onFormTried();
    },
    true,
  );
}

const groundOf = (doc: Document | null | undefined): string | null => {
  const page = doc?.querySelector('.ls-site');
  return page ? pageGround(page) : null;
};

export function PreviewFrame({
  html,
  route,
  ownerId,
  title,
  view,
  onPage,
  onFormTried,
  transition,
}: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const moves = useRef(transition);
  useEffect(() => {
    moves.current = transition;
  }, [transition]);
  const shown = useRef<{ route: string; html: string } | null>(null);
  // The page's ground at its top, for the strip over it: read from each document drawn, and again at a new width.
  const [ground, setGround] = useState<string | null>(null);
  const strip = view.body?.strip ?? 0;
  const handlers = useRef<Handlers>({ onPage, onFormTried });
  useEffect(() => {
    handlers.current = { onPage, onFormTried };
  }, [onPage, onFormTried]);
  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const was = shown.current;
    if (was && was.html === html && was.route === route) return;
    const samePage = was?.route === route;
    const draw = (loaded?: () => void) => {
      const y = samePage ? (frame.contentWindow?.scrollY ?? 0) : 0;
      const onLoad = () => {
        frame.removeEventListener('load', onLoad);
        const doc = frame.contentDocument;
        loaded?.();
        if (!doc) return;
        wirePreviewPage(doc, handlers);
        fillPictures(doc, ownerId);
        leaveOutBroken(doc);
        if (y) frame.contentWindow?.scrollTo(0, y);
        setGround(groundOf(doc));
        // The page's entrances, as its published script plays them, from here: the sandbox runs no script
        // (docs/specs/030-site/animation.md "The editor and Preview"). Run after the scroll, so what is in view
        // shows as it is.
        startAnimations(doc);
        // A header that stays in view closes its menu and measures itself, as its published script does.
        startHeader(doc);
      };
      frame.addEventListener('load', onLoad);
      // The renderer's own markup: every piece of content in it escaped (builtMarkup's contract). The editor's own
      // pictures wait for their bytes, fetched with the person's token, as on the canvas.
      setSrcdoc(frame, builtMarkup(deferPictures(html)));
      shown.current = { route, html };
    };
    if (!samePage) {
      const t = moves.current;
      if (!was || !t) draw();
      else
        void playPageChange({
          theme: t.theme,
          direction: transitionDirection(t.routes, was.route, route),
          box: () => frame,
          change: () => new Promise<void>((done) => draw(done)),
        });
      return;
    }
    const t = setTimeout(draw, REDRAW_MS);
    return () => clearTimeout(t);
  }, [html, route, ownerId]);
  useEffect(() => {
    if (strip) setGround(groundOf(ref.current?.contentDocument));
  }, [strip, view.width]);
  const { appearance } = useAppearance();
  const { width, height, scale, body } = view;
  const g = body?.geometry;
  // One tree for a device, a width and the whole window, so a change between them only changes sizes: the page is
  // never loaded again, and keeps its scroll. The body is outside the scaled box, drawn at the size it is shown.
  return (
    <div
      data-preview-stage=""
      className={body ? 'absolute left-1/2 top-6 shrink-0' : 'h-full shrink-0'}
      style={{
        width: g ? g.width * scale : (width ?? '100%'),
        ...(g ? { height: g.height * scale, marginLeft: (-g.width * scale) / 2 } : {}),
      }}
    >
      <div
        className={`overflow-hidden ${
          g
            ? 'absolute'
            : width
              ? 'h-full shadow-xl ring-1 ring-slate-900/10 dark:ring-white/10'
              : 'h-full'
        }`}
        style={
          g
            ? {
                left: g.screen.x * scale,
                top: (g.screen.y + strip) * scale,
                width: g.screen.width * scale,
                height: height! * scale,
                borderRadius: g.radii
                  .map((r, i) => `${strip && i < 2 ? 0 : r * scale}px`)
                  .join(' '),
              }
            : undefined
        }
      >
        <div
          className={`origin-top-left ${g ? '' : 'h-full'}`}
          style={g ? { width: width!, height: height!, transform: `scale(${scale})` } : undefined}
        >
          <iframe
            ref={ref}
            title={title}
            sandbox={PREVIEW_SANDBOX}
            data-site-preview=""
            className={`block border-0 bg-white ${width ? '' : 'w-full'} ${height ? '' : 'h-full'}`}
            style={{ ...(width ? { width } : {}), ...(height ? { height } : {}) }}
          />
        </div>
      </div>
      {g && strip ? <ScreenStrip geometry={g} strip={strip} scale={scale} ground={ground} /> : null}
      {g ? (
        <DeviceBody
          geometry={g}
          scale={scale}
          finish={appearance === 'dark' ? 'graphite' : 'silver'}
        />
      ) : null}
    </div>
  );
}
