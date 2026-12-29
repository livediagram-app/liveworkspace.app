'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';

// The active tab's look, for a Diagrams (Concepts) gallery's previews (diagram-previews, Work Trackers 1922 and 1955):
// its scheme, canvas and type, so a card shows what lands on THIS tab. Given by the canvas host, which holds the tab,
// rather than threaded through the chrome and the palette's props. Only the look's own fields, kept while they are
// unchanged: an edit to the tab's elements never reaches the palette.

/** The tab fields a preview is drawn in where the canvas draws the tab's own scheme and backdrop (livediagram,
 *  livedocuments, livedesign): its scheme, canvas and type. They are also the look's identity, which the pictures'
 *  cache keys on (diagram-previews `previewLookKey`). */
export const TAB_PREVIEW_LOOK_FIELDS = [
  'theme',
  'backgroundColor',
  'backgroundPattern',
  'patternColor',
  'backgroundOpacity',
  'font',
  'finish',
  'defaultTextSize',
] as const;

/** The look fields for an editor whose pages carry their own paint (livedocuments, livedesign): the tab's, then the
 *  tone of the page a tap lands on (`pageTone`, the current page's fill; absent on the plain paper or off pages), so a
 *  card is drawn for that page as the canvas draws what lands on it. */
export const PAGE_PREVIEW_LOOK_FIELDS = [...TAB_PREVIEW_LOOK_FIELDS, 'pageTone'] as const;

/** An editor's look context, made once at module scope with the fields its previews are drawn in. Outside an editor
 *  (a test, a story) the look is empty: the previews are drawn on a Default tab. */
export function createPreviewLook<L extends object>(fields: readonly (keyof L & string)[]) {
  const NO_LOOK = {} as L;
  const Context = createContext<L>(NO_LOOK);

  function PreviewLookProvider({ tab, children }: { tab: L; children: ReactNode }) {
    // The fields' values as one key: the look is a new object only when one of them changes.
    const key = JSON.stringify(fields.map((f) => tab[f] ?? null));
    const look = useMemo(() => {
      const values = JSON.parse(key) as unknown[];
      const picked: Partial<Record<keyof L, unknown>> = {};
      fields.forEach((f, i) => {
        if (values[i] !== null) picked[f] = values[i];
      });
      return picked as L;
    }, [key]);
    return <Context.Provider value={look}>{children}</Context.Provider>;
  }

  /** The active tab's look, the previews are drawn in. */
  function usePreviewLook(): L {
    return useContext(Context);
  }

  return { PreviewLookProvider, usePreviewLook };
}
