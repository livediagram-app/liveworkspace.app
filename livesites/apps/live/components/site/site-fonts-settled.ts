'use client';
// The site's own fonts, settled before the frame is first shown (docs/specs/004-interface-design/site-editor.md
// "Opening a site moves nothing"): a page drawn in the fallback font and then in the theme's reflows its words, and
// every section below them moves.
import { useEffect, useState } from 'react';

/** The longest the opening frame waits for the site's fonts, ms: a slow or failed font load still shows the page. */
export const FONTS_WAIT_MS = 1000;

/** Resolves once the site's font stylesheet (`href`, added by loadSiteFonts) has loaded and the fonts it names that the
 *  page uses have loaded too. */
export function fontsSettle(href: string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  const link = [...document.querySelectorAll<HTMLLinkElement>('link[data-site-fonts]')].find(
    (l) => l.getAttribute('href') === href,
  );
  const sheet =
    link && !link.sheet
      ? new Promise<void>((done) => {
          link.addEventListener('load', () => done(), { once: true });
          link.addEventListener('error', () => done(), { once: true });
        })
      : Promise.resolve();
  // A frame after the sheet, so the page's words have been styled with its faces and their loads have begun.
  return sheet
    .then(() => new Promise<void>((done) => requestAnimationFrame(() => done())))
    .then(() => document.fonts.ready)
    .then(() => undefined);
}

// The stylesheets whose fonts have settled in this page load: a frame drawn again with them (the canvas remounted)
// shows at once.
const settledHrefs = new Set<string>();

/** Whether the site's fonts (`href`) have settled, or FONTS_WAIT_MS has passed. Once true, true for good: a font
 *  changed later (Style's Type) never hides the page again. */
export function useFontsSettled(href: string): boolean {
  const [settled, setSettled] = useState(() => !href || settledHrefs.has(href));
  useEffect(() => {
    if (settled) return;
    let live = true;
    const done = () => {
      settledHrefs.add(href);
      if (live) setSettled(true);
    };
    const late = window.setTimeout(done, FONTS_WAIT_MS);
    void fontsSettle(href).then(done);
    return () => {
      live = false;
      window.clearTimeout(late);
    };
  }, [href, settled]);
  return settled;
}
