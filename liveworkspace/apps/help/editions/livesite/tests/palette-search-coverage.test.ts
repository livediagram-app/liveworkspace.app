import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { searchArticles } from '@/lib/articles';

// Every name the site's bars show must find something in the help centre.
//
// searchArticles matches an article's title, description and keywords, never its BODY, so an article can explain a
// thing thoroughly and still be unfindable by its own name. livesite's help is a site's: a site tab holds no loose
// elements, so the palette's tiles (the shapes, arrows, stickers and the rest, livedesign's) are not what a person
// looks up. What they press is the category bar (docs/specs/004-interface-design/site-editor.md "The category bar"):
// each section kind by its short name, More Categories, Theme and Shuffle; the page chip, which opens Pages; and the
// view switches beside Zoom (Show Tablet, Preview Dark, and on a phone the width button and Design).
//
// Reading livesite's source from apps/help is the coupling ui-labels-in-articles, repo-paths-in-docs and
// shortcut-coverage already take on: the help centre's findability genuinely depends on the editor's vocabulary.
const LIVESITE = new URL('../../../../../../livesite/', import.meta.url);
const read = (path: string) => readFileSync(fileURLToPath(new URL(path, LIVESITE)), 'utf8');

function toolbarNames(): string[] {
  // The kinds' short names, as the bar's buttons show them.
  const kinds = read('packages/templates/src/site/section-library.ts');
  const names = [...kinds.matchAll(/\bshort: '([^']+)'/g)].map((m) => m[1]!);
  // Theme and Shuffle close the bar.
  const trailing = read('apps/live/components/site/bar/SiteBarTrailing.tsx');
  names.push(...[...trailing.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]!));
  // The view switches: Show Tablet and Hide Tablet are one button, named by an expression.
  const views = read('apps/live/components/site/SiteViewControls.tsx');
  names.push(...[...views.matchAll(/(?<![-\w])label="([^"]+)"/g)].map((m) => m[1]!));
  if (views.includes("'Show Tablet'")) names.push('Tablet');
  // The page chip opens Pages.
  if (read('apps/live/components/site/SitePageChip.tsx').includes('`Pages, on '))
    names.push('Pages');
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
        'Theme',
        'Shuffle',
        'Tablet',
        'Preview Dark',
        'Design',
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
