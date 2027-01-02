'use client';

// The Preview (docs/specs/004-interface-design/site-editor.md "Preview"): the editor page at `/site/<id>/preview`
// draws this in the editor's place, under the editor's own load, sign in and grants, so only someone who can open the
// site sees it. The latest draft, drawn by the published build's renderer (@livesites/site-build's previewPage),
// on the device the editor shows (docs/specs/004-interface-design/device-preview.md "Preview") and interactive; it follows the draft live, as the editor's room brings each edit. Its pages are
// addresses of their own, so Back, Forward and a reload work as on the published site.
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Breakpoint } from '@livesites/design/site';
import { previewPage, previewPageOf, siteOfTabs } from '@livesites/site-build';
import { useEditorContext } from '@/app/site/[id]/EditorContext';
import { editorHref, previewHref, previewRouteFromPath } from '@/lib/preview-path';
import { useConceptDrawer } from '@/lib/concept-drawer';
import { readAt } from '@liveworkspace/workbench/lib/read-at';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useViewportHeight } from '@liveworkspace/workbench/hooks/ui/useViewportHeight';
import { useViewportWidth } from '@liveworkspace/workbench/hooks/ui/useViewportWidth';
import { useConnectedReads } from '../connected/useConnectedReads';
import { PreviewBar } from './PreviewBar';
import { PreviewDay } from './PreviewDay';
import { usePreviewDay } from './usePreviewDay';
import { PreviewFrame } from './PreviewFrame';
import { PREVIEW_ROOM, previewFrameFor, previewOffers, previewView } from './preview-device';
import { frameDeviceLabel, type FrameDevice } from '../devices';
import { openOn } from '../site-frame';
import { useKeptFrame } from './useKeptFrame';

/** How long the forms notice stays. */
const NOTICE_MS = 4000;
export const FORMS_NOTICE = "Forms don't send in preview. Publish the site to take answers.";

/** Back to Editor: the editor tab that opened this one, closing it; else the editor, here. */
export function backToEditor(siteId: string, win: Window = window): void {
  try {
    const opener = win.opener as Window | null;
    if (opener && !opener.closed && opener.location.origin === win.location.origin) {
      opener.focus();
      win.close();
      // A tab the browser will not let a script close stays: then it goes to the editor itself.
      setTimeout(() => {
        if (!win.closed) win.location.assign(editorHref(siteId));
      }, 200);
      return;
    }
  } catch {
    // The opener is on another origin by now: go to the editor here.
  }
  win.location.assign(editorHref(siteId));
}

const routeHere = () => previewRouteFromPath(window.location.pathname) ?? '/';

export function SitePreview() {
  const { siteId, tabs, selfParticipant } = useEditorContext();
  const draft = useMemo(() => siteOfTabs(tabs), [tabs]);
  // The day shown: what the site's rules have up then, over the draft or the published copy (timed-changes.md).
  const day = usePreviewDay(draft);
  const site = day.drawn?.site ?? null;
  const { notice: bar, marks, connected: published } = day.drawn ?? {};
  const reads = useConnectedReads(draft);
  const connected = published ?? reads;
  const ownerId = selfParticipant?.id ?? null;
  const [route, setRoute] = useState(routeHere);
  // The device the editor shows, as it remembers it, and again when the editor beside this tab changes it.
  const phone = useIsMobileViewport();
  const kept = useKeptFrame(siteId ?? null);
  const picked = useMemo(() => openOn(kept, phone), [kept, phone]);
  // What the bar chose over it, a breakpoint's device or the full window, until the editor shows another device.
  const [chosen, setChosen] = useState<{ what: Breakpoint | 'full'; over: FrameDevice } | null>(
    null,
  );
  const choice = chosen && (chosen.what === 'full' || chosen.over === picked) ? chosen.what : null;
  const setChoice = (what: Breakpoint | 'full') => setChosen({ what, over: picked });
  const [notice, setNotice] = useState(0);
  const [opened] = useState(() => Date.now());
  useEffect(() => {
    const onPop = () => setRoute(routeHere());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(0), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);
  const goTo = useCallback(
    (next: string) => {
      if (!siteId) return;
      if (next !== routeHere()) window.history.pushState(null, '', previewHref(siteId, next));
      setRoute(next);
    },
    [siteId],
  );
  const onFormTried = useCallback(() => setNotice(Date.now()), []);
  const page = site ? previewPageOf(site, route) : null;
  // A Concept Graphic is drawn by the canvas export's renderer, loaded once a site has one (lib/concept-drawer.ts).
  const concepts = useConceptDrawer(!!site?.sections.some((s) => s.kind === 'concept'));
  const doc = useMemo(
    () =>
      readAt(concepts, () =>
        site && page && siteId
          ? previewPage(site, page.id, {
              pageHref: (r) => previewHref(siteId, r),
              connected,
              ...(bar ? { notice: bar } : {}),
              ...(marks && (marks.nodes.length || marks.notice) ? { marks } : {}),
            })
          : null,
      ),
    [site, page, siteId, connected, concepts, bar, marks],
  );
  const back = () => siteId && backToEditor(siteId);
  const theme = site?.theme;
  const pages = site?.pages;
  const transition = useMemo(
    () => (theme && pages ? { theme, routes: pages.map((p) => p.route) } : undefined),
    [theme, pages],
  );
  const windowSize = { width: useViewportWidth(), height: useViewportHeight() };
  const frame = choice && choice !== 'full' ? previewFrameFor(choice, picked) : picked;
  const view = previewView({
    frame,
    full: choice === 'full',
    phone,
    window: windowSize,
    foot: day.on ? PREVIEW_ROOM.bottomWithDay : PREVIEW_ROOM.bottom,
  });
  return (
    <main
      data-site-preview-view=""
      className={`fixed inset-0 flex justify-center overflow-hidden ${view.width ? 'bg-slate-100 dark:bg-slate-900' : 'bg-white'}`}
    >
      {doc ? (
        <PreviewFrame
          html={doc.html}
          route={route}
          ownerId={ownerId}
          title={`Preview of ${doc.title}`}
          view={view}
          onPage={goTo}
          onFormTried={onFormTried}
          transition={transition}
        />
      ) : (
        <NoPage
          words={site ? 'No page at this address.' : 'This site has no pages yet.'}
          onHome={site && route !== '/' && previewPageOf(site, '/') ? () => goTo('/') : null}
        />
      )}
      {notice ? (
        <div
          role="status"
          data-preview-notice=""
          className="pointer-events-none fixed inset-x-0 bottom-14 z-10 flex justify-center px-3"
        >
          <p className="rounded-full bg-slate-900/90 px-3.5 py-2 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 backdrop-blur">
            {FORMS_NOTICE}
          </p>
        </div>
      ) : null}
      {day.on ? (
        <PreviewDay
          timed={day.timed}
          up={day.up}
          moment={day.moment}
          onMoment={day.setMoment}
          of={day.of}
          onOf={day.show}
          missing={day.missing}
          now={opened}
        />
      ) : null}
      <PreviewBar
        device={view.shown}
        deviceName={(d) => frameDeviceLabel(previewFrameFor(d, picked))}
        offers={(d) => previewOffers(d, picked, windowSize, phone)}
        onDevice={setChoice}
        full={choice === 'full'}
        onFull={phone ? null : () => setChoice('full')}
        hasForms={!!doc?.hasForms}
        onBack={back}
      />
    </main>
  );
}

function NoPage({ words, onHome }: { words: string; onHome: (() => void) | null }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
      <p>{words}</p>
      {onHome ? (
        <button
          type="button"
          onClick={onHome}
          className="h-8 cursor-pointer rounded-lg px-3 text-xs font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-slate-800"
        >
          Go to the Home Page
        </button>
      ) : null}
    </div>
  );
}
