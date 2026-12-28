// The files connected content adds to a build (blueprint reads-and-publish.md "The build"): the feeds, the docs search
// indexes and the forms the host takes, as the plan placed them, and the two scripts, written only when a page uses
// them and linked only from those pages.
import type { DrawnPage } from '../draw';
import { file, TYPES } from '../files';
import { shortHash } from '../hash';
import type { BuildFile } from '../types';
import type { ConnectedPlan } from './plan';
import { DOCS_SEARCH_JS, FORM_JS } from './scripts';

export type ConnectedFiles = {
  files: BuildFile[];
  /** The scripts a page links: the docs search on a page drawing Docs, the form's on one drawing a Form. */
  scriptsOf: (d: DrawnPage) => BuildFile[];
};

export async function connectedFiles(
  drawn: readonly DrawnPage[],
  plan: Pick<ConnectedPlan, 'files'>,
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
  const formFile = drawn.some(sends)
    ? await file(`_assets/form.${await shortHash(FORM_JS)}.js`, TYPES.js, FORM_JS, 'immutable')
    : null;
  for (const f of [searchFile, formFile]) if (f) files.push(f);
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
    [d.kinds.has('docs') ? searchFile : null, sends(d) ? formFile : null].filter(
      (f): f is BuildFile => !!f,
    );
  return { files, scriptsOf };
}
