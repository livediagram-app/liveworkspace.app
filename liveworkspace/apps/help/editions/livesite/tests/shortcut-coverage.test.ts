import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { articlesFor } from '@liveworkspace/help-registry/catalogue';
import { readScoped } from '@/lib/testing/scoped-articles';

// livesite's keyboard reference is Settings › Keyboard, and only that.
//
// The other editions pin the shared Keyboard Shortcuts article to their editor's key tables. livesite's help does not
// show that article: a site tab has no canvas tools and no elements, so the fork's tool, shape and element keys are
// off there (livesite docs/specs/004-interface-design/site-editor.md "Keyboard"), and what is left (the site's own
// keys, the zoom chords, Shift+1, Space-drag and Z) is the short list Settings' Keyboard category shows. That list is
// pinned to the editor's bindings by livesite's own apps/live/components/dialogs/shortcut-sections.test.ts.
//
// So this guard checks the help says the same: no Keyboard Shortcuts article in livesite's help, no note for livesite
// left in it (a reader of All Apps would read the fork's keys as livesite's), and the Settings article, as livesite
// shows it, sends a reader to Settings' own list rather than to an article that is not there.
const ROOT = fileURLToPath(new URL('../../../../../../livesite/', import.meta.url));
const SECTIONS_SRC = `${ROOT}/apps/live/components/dialogs/shortcut-sections.ts`;
const ARTICLE = 'tips-and-tricks/keyboard-shortcuts';
const ARTICLE_FILE = fileURLToPath(new URL(`../../../app/${ARTICLE}/page.mdx`, import.meta.url));

describe("livesite's keyboard reference is Settings' Keyboard list", () => {
  it('lists the site keys the editor binds (guard against this test going blind)', () => {
    const src = readFileSync(SECTIONS_SRC, 'utf8');
    for (const label of ['Shuffle the Look', 'Duplicate the Section', 'Zoom to Fit', 'Zen Mode']) {
      expect(src).toContain(label);
    }
  });

  it("has no Keyboard Shortcuts article in livesite's help", () => {
    const paths = articlesFor('livesite').map((a) => `${a.categorySlug}/${a.slug}`);
    expect(paths).not.toContain(ARTICLE);
  });

  it('leaves no livesite note in the shared Keyboard Shortcuts article', () => {
    expect(readFileSync(ARTICLE_FILE, 'utf8')).not.toMatch(/livesite/);
  });

  it('points a livesite reader at Settings, not at the article', () => {
    // readScoped drops other apps' notes; a <NotFor app="livesite"> passage is dropped here too.
    const settings = readScoped('user-interface/settings/page.mdx').replace(
      /<NotFor app="[^"]*\blivesite\b[^"]*">[\s\S]*?<\/NotFor>/g,
      '',
    );
    expect(settings).toContain('**All Shortcuts**');
    expect(settings).not.toContain(`/help/${ARTICLE}/`);
  });
});
