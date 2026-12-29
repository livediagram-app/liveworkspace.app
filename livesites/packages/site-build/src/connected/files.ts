// The files connected content adds to a build (blueprint reads-and-publish.md "The build"): the feeds, the docs search
// indexes and the forms the host takes, as the plan placed them, and the scripts, written only when a page uses
// them and linked only from those pages.
import { ANIM_JS } from '@livesites/design/site';
import type { DrawnPage } from '../draw';
import { file, TYPES } from '../files';
import { shortHash } from '../hash';
import type { BuildFile } from '../types';
import { DECK_KIND, ZOOM_KIND, type ConnectedPlan } from './plan';
import { DECK_JS, DIAGRAM_ZOOM_JS, DOCS_SEARCH_JS, formScript } from './scripts';

export type ConnectedFiles = {
  files: BuildFile[];
  /** The scripts a page links: the docs search on a page drawing Docs, the form's on one drawing a Form, the motion
   *  script on one with an animated node. */
  scriptsOf: (d: DrawnPage) => BuildFile[];
  /** Whether a page posts a form (a Form or Contact section): its policy takes Turnstile (hosting.md "The person
   *  check"). */
  sends: (d: DrawnPage) => boolean;
};

export async function connectedFiles(
  drawn: readonly DrawnPage[],
  plan: Pick<ConnectedPlan, 'files'>,
  /** The person check's site key and the site's id, written into the form script; null sends no widget. */
  challenge: { siteKey: string; siteId: string } | null = null,
): Promise<ConnectedFiles> {
  const files: BuildFile[] = [];
  const searchFile = drawn.some((d) => d.kinds.has('docs'))
    ? await file(
        `_assets/docs-search.${await shortHash(DOCS_SEARCH_JS)}.js`,
        TYPES.js,
        DOCS_SEARCH_JS,
        'immutable',
      )
    : null;
  const sends = (d: DrawnPage) => d.kinds.has('form') || d.kinds.has('contact');
  const formJs = formScript(challenge);
  const formFile = drawn.some(sends)
    ? await file(`_assets/form.${await shortHash(formJs)}.js`, TYPES.js, formJs, 'immutable')
    : null;
  const own = async (name: string, kind: string, body: string) =>
    drawn.some((d) => d.kinds.has(kind))
      ? await file(`_assets/${name}.${await shortHash(body)}.js`, TYPES.js, body, 'immutable')
      : null;
  // A Zoomable diagram's and a Slideshow's scripts (connected-content.md "Diagrams", "Slides").
  const zoomFile = await own('diagram-zoom', ZOOM_KIND, DIAGRAM_ZOOM_JS);
  const deckFile = await own('deck', DECK_KIND, DECK_JS);
  // A page with an animated node starts its entrances (docs/specs/030-site/animation.md "The script").
  const animates = (d: DrawnPage) => d.body.includes(' data-anim="');
  const motionFile = drawn.some(animates)
    ? await file(`_assets/motion.${await shortHash(ANIM_JS)}.js`, TYPES.js, ANIM_JS, 'immutable')
    : null;
  for (const f of [searchFile, formFile, zoomFile, deckFile, motionFile]) if (f) files.push(f);
  for (const f of plan.files)
    files.push(
      await file(
        f.path,
        f.contentType,
        f.body,
        f.path.startsWith('_assets/') ? 'immutable' : 'revalidate',
      ),
    );
  const scriptsOf = (d: DrawnPage): BuildFile[] =>
    [
      d.kinds.has('docs') ? searchFile : null,
      sends(d) ? formFile : null,
      d.kinds.has(ZOOM_KIND) ? zoomFile : null,
      d.kinds.has(DECK_KIND) ? deckFile : null,
      animates(d) ? motionFile : null,
    ].filter((f): f is BuildFile => !!f);
  return { files, scriptsOf, sends };
}
