import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { searchArticles } from '@/lib/articles';

// Every name the site toolbar shows must find something in the help centre.
//
// searchArticles matches an article's title, description and keywords, never its BODY, so an article can explain a
// thing thoroughly and still be unfindable by its own name. livesite's help is a site's: a site tab holds no loose
// elements, so the palette's tiles (the shapes, arrows, stickers and the rest, livedesign's) are not what a person
// looks up. What they press is the site toolbar (docs/specs/004-interface-design/site-editor.md "The chrome"): the
// category bar (each section kind by its short name, and More Categories), Pages, the Desktop, Tablet and Phone
// switch, Preview Dark and Design, and Style at the bottom right.
//
// Reading apps/live from apps/help is the coupling ui-labels-in-articles, repo-paths-in-docs and shortcut-coverage
// already take on: the help centre's findability genuinely depends on the editor's vocabulary.
const SITE = '../../../../../../livesite/apps/live/components/site/';
const TOOLBAR = fileURLToPath(new URL(`${SITE}SiteToolbar.tsx`, import.meta.url));
const FRAME = fileURLToPath(new URL(`${SITE}site-frame.ts`, import.meta.url));
const KINDS = fileURLToPath(
  new URL(
    '../../../../../../livesite/packages/templates/src/site/section-library.ts',
    import.meta.url,
  ),
);
const CHROME = fileURLToPath(
  new URL(
    '../../../../../../livesite/apps/live/components/canvas/CanvasChrome.tsx',
    import.meta.url,
  ),
);

function toolbarNames(): string[] {
  const names = [...readFileSync(TOOLBAR, 'utf8').matchAll(/(?<![-\w])label="([^"]+)"/g)].map(
    (m) => m[1]!,
  );
  // The breakpoint switch is named by FRAME_LABEL, and Style is the corner strip's title.
  const frame = readFileSync(FRAME, 'utf8').split('export const FRAME_LABEL')[1]!.split('};')[0]!;
  for (const m of frame.matchAll(/^\s+(?:desktop|tablet|phone): '([A-Z]\w+)',$/gm))
    names.push(m[1]!);
  if (/title="Style"/.test(readFileSync(CHROME, 'utf8'))) names.push('Style');
  // The category bar's kinds, by the short names its buttons show, and its More.
  for (const m of readFileSync(KINDS, 'utf8').matchAll(/\bshort: '([^']+)'/g)) names.push(m[1]!);
  names.push('More Categories');
  return [...new Set(names)];
}

describe('the help centre can be searched for what the site toolbar calls things', () => {
  it('reads real toolbar names (guard against this test going blind)', () => {
    expect(toolbarNames()).toEqual(
      expect.arrayContaining([
        'Hero',
        'Quotes',
        'Action',
        'Pages',
        'Desktop',
        'Tablet',
        'Phone',
        'Preview Dark',
        'Design',
        'Style',
      ]),
    );
  });

  it('does not simply match everything', () => {
    // The other way this guard could pass vacuously: a search that returns the whole catalogue for any input would
    // "find" every name.
    expect(searchArticles('zzzznotathing')).toHaveLength(0);
  });

  it('finds an article for every toolbar name', () => {
    const missing = toolbarNames()
      .filter((c) => searchArticles(c).length === 0)
      .sort();
    expect(missing).toEqual([]);
  });
});
