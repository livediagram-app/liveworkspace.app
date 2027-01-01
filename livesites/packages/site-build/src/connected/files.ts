// The files connected content adds to a build (blueprint reads-and-publish.md "The build"): the feeds, the docs search
// indexes and the forms the host takes, as the plan placed them, and the scripts, written only when a page uses
// them and linked only from those pages.
import { ANIM_JS, HEADER_JS, STICKY_CLASS } from '@livesites/design/site';
import type { DrawnPage } from '../draw';
import { file, TYPES } from '../files';
import { shortHash } from '../hash';
import type { BuildFile } from '../types';
import { DECK_KIND, ZOOM_KIND, type ConnectedPlan } from './plan';
import { MEDIA_JS } from '../media/script';
import { DECK_JS, DIAGRAM_ZOOM_JS, DOCS_SEARCH_JS, formScript } from './scripts';

/** A page whose header stays in view, by the header's own class. */
const STICKY_HEADER = new RegExp(`<header [^>]*\\b${STICKY_CLASS}\\b`);

export type ConnectedFiles = {
  files: BuildFile[];
  /** The scripts a page links: the docs search on a page drawing Docs, the form's on one drawing a Form, the motion
   *  script on one with an animated node. */
  scriptsOf: (d: DrawnPage) => BuildFile[];
  /** Whether a page posts a form (a Form or Contact section). */
  sends: (d: DrawnPage) => boolean;
};

export async function connectedFiles(
  drawn: readonly DrawnPage[],
  plan: Pick<ConnectedPlan, 'files'>,
  /** Whether the person check is on (hosting.md "The person check"): the form script then posts plainly. */
  checked = false,
): Promise<ConnectedFiles> {
  const files: BuildFile[] = [];
  // A script's file, named by its bytes, when a page of the build uses it.
  const script = async (name: string, body: string, uses: (d: DrawnPage) => boolean) =>
    drawn.some(uses)
      ? await file(`_assets/${name}.${await shortHash(body)}.js`, TYPES.js, body, 'immutable')
      : null;
  const draws = (kind: string) => (d: DrawnPage) => d.kinds.has(kind);
  const sends = (d: DrawnPage) => d.kinds.has('form') || d.kinds.has('contact');
  // A page with an animated node starts its entrances (docs/specs/030-site/animation.md "The script").
  const animates = (d: DrawnPage) => d.body.includes(' data-anim="');
  const searchFile = await script('docs-search', DOCS_SEARCH_JS, draws('docs'));
  const formFile = await script('form', formScript(checked), sends);
  // A Zoomable diagram's and a Slideshow's scripts (connected-content.md "Diagrams", "Slides").
  const zoomFile = await script('diagram-zoom', DIAGRAM_ZOOM_JS, draws(ZOOM_KIND));
  const deckFile = await script('deck', DECK_JS, draws(DECK_KIND));
  const motionFile = await script('motion', ANIM_JS, animates);
  // A page with a video or an embed to open (docs/specs/030-site/video-and-embeds.md "What loads, and when").
  const plays = (d: DrawnPage) => d.body.includes(' data-v="');
  const mediaFile = await script('media', MEDIA_JS, plays);
  // A header that stays in view (docs/specs/030-site/section-library.md "A header that stays in view").
  const sticks = (d: DrawnPage) => STICKY_HEADER.test(d.body);
  const headerFile = await script('header', HEADER_JS, sticks);
  for (const f of [searchFile, formFile, zoomFile, deckFile, motionFile, mediaFile, headerFile])
    if (f) files.push(f);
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
      plays(d) ? mediaFile : null,
      sticks(d) ? headerFile : null,
    ].filter((f): f is BuildFile => !!f);
  return { files, scriptsOf, sends };
}
