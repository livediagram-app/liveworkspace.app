import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { searchArticles } from '@/lib/articles';

// Every name the site toolbar shows must find something in the help centre.
//
// searchArticles matches an article's title, description and keywords, never its BODY, so an article can explain a
// thing thoroughly and still be unfindable by its own name. livesite's help is a site's: a site tab holds no loose
// elements, so the palette's tiles (the shapes, arrows, stickers and the rest, livedesign's) are not what a person
// looks up. What they press is the site toolbar (docs/specs/004-interface-design/site-editor.md "The chrome"): Pages,
// Add Section, Theme, Shuffle, the breakpoint buttons, Show Tablet, Preview Dark and Design.
//
// Reading apps/live from apps/help is the coupling ui-labels-in-articles, repo-paths-in-docs and shortcut-coverage
// already take on: the help centre's findability genuinely depends on the editor's vocabulary.
const TOOLBAR = fileURLToPath(
  new URL('../../../../../../livesite/apps/live/components/site/SiteToolbar.tsx', import.meta.url),
);

function toolbarNames(): string[] {
  const src = readFileSync(TOOLBAR, 'utf8');
  const names = [...src.matchAll(/(?<![-\w])label="([^"]+)"/g)].map((m) => m[1]!);
  // Show Tablet and Hide Tablet are one button, named by an expression; the phone's width button is named by the
  // width it draws.
  if (src.includes("'Show Tablet'")) names.push('Tablet');
  return [...new Set(names)];
}

describe('the help centre can be searched for what the site toolbar calls things', () => {
  it('reads real toolbar names (guard against this test going blind)', () => {
    expect(toolbarNames()).toEqual(
      expect.arrayContaining([
        'Pages',
        'Add Section',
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
