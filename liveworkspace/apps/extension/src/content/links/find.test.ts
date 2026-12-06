import { describe, expect, it } from 'vitest';
import { itemUrl } from '../../shared/apps';
import { badgeable, findItemLinks, linkOf } from './find';
import { fieldHints, looksLikeMarkdown, pastedRange, titleLinkHtml, titleLinkText } from './paste';
import { placeAbove, placeBelow } from './place';

const diagram = itemUrl('livediagram', 'abc123');
const plan = itemUrl('liveplanner', 'plan42');

function page(html: string) {
  document.body.innerHTML = html;
  return document.body;
}

describe('findItemLinks', () => {
  it('finds text links to our items and nothing else', () => {
    page(`
      <a id="a" href="${diagram}">Checkout Flow</a>
      <a id="b" href="${plan}#t=board">the plan</a>
      <a href="https://example.com/document/abc123">other site</a>
      <a href="${diagram}"><img alt=""></a>
      <a href="${diagram}">  </a>
      <div contenteditable="true"><a href="${diagram}">in an editor</a></div>
    `);
    const found = findItemLinks(document, 300, new WeakSet());
    expect(found.map((f) => f.a.id)).toEqual(['a', 'b']);
    expect(found[1]?.link).toEqual({ app: 'liveplanner', id: 'plan42', tab: 'board' });
  });

  it('keeps to its budget and never looks at a link twice', () => {
    page(Array.from({ length: 5 }, (_, i) => `<a href="${diagram}${i}x">L${i}</a>`).join(''));
    const seen = new WeakSet<HTMLAnchorElement>();
    expect(findItemLinks(document, 3, seen)).toHaveLength(3);
    expect(findItemLinks(document, 10, seen)).toHaveLength(2);
    expect(findItemLinks(document, 10, seen)).toHaveLength(0);
    expect(findItemLinks(document, 0, new WeakSet())).toHaveLength(0);
  });

  it('takes a link itself as the root', () => {
    const a = page(`<a href="${diagram}">x</a>`).querySelector('a') as HTMLAnchorElement;
    expect(findItemLinks(a, 5, new WeakSet())).toHaveLength(1);
  });

  it('reads the link an event happened in', () => {
    page(`<a href="${diagram}"><b id="in">Flow</b></a><span id="out">x</span>`);
    expect(linkOf(document.getElementById('in'))?.link.id).toBe('abc123');
    expect(linkOf(document.getElementById('out'))).toBeNull();
    expect(linkOf(null)).toBeNull();
  });

  it('leaves a contenteditable="false" island alone', () => {
    const a = page(`<div contenteditable="false"><a href="${diagram}">x</a></div>`).querySelector(
      'a',
    ) as HTMLAnchorElement;
    expect(badgeable(a)).toBe(true);
  });
});

describe('paste as', () => {
  it('writes Markdown for a field that reads as Markdown, else Title (url)', () => {
    expect(titleLinkText('Checkout Flow', diagram, true)).toBe(`[Checkout Flow](${diagram})`);
    expect(titleLinkText('A [draft]', diagram, true)).toBe(`[A \\[draft\\]](${diagram})`);
    // A title's backslash is escaped first, so `\]` cannot close the link text; a URL's parentheses cannot close it.
    expect(titleLinkText('a\\]b', diagram, true)).toBe(`[a\\\\\\]b](${diagram})`);
    expect(titleLinkText('X', 'https://x.test/a(b)', true)).toBe('[X](https://x.test/a%28b%29)');
    expect(titleLinkText('Checkout Flow', diagram, false)).toBe(`Checkout Flow (${diagram})`);
    expect(titleLinkText('  ', diagram, false)).toBe(`${diagram} (${diagram})`);
  });

  it('tells Markdown by the field’s words or what it holds', () => {
    expect(looksLikeMarkdown('', 'js-comment-field comment-body')).toBe(true);
    expect(looksLikeMarkdown('', 'markdown-editor')).toBe(true);
    expect(looksLikeMarkdown('See **this**', '')).toBe(true);
    expect(looksLikeMarkdown('- one\n- two', '')).toBe(true);
    expect(looksLikeMarkdown('Hello there', 'search')).toBe(false);
  });

  it('reads hints from a field and its parents', () => {
    page(
      `<div class="markdown-body"><form><textarea id="t" name="body" placeholder="Leave a comment"></textarea></form></div>`,
    );
    expect(fieldHints(document.getElementById('t'))).toMatch(/markdown-body/);
    expect(fieldHints(null)).toBe('');
  });

  it('escapes the title link’s markup', () => {
    expect(titleLinkHtml('<b>"x"</b>', 'https://a.b/?q=1&r=2')).toBe(
      '<a href="https://a.b/?q=1&amp;r=2">&lt;b&gt;&quot;x&quot;&lt;/b&gt;</a>',
    );
  });

  it('finds the pasted URL just before the caret', () => {
    const value = `see ${diagram} and ${diagram}!`;
    const caret = value.lastIndexOf('!');
    expect(pastedRange(value, diagram, caret)).toEqual({
      start: caret - diagram.length,
      end: caret,
    });
    expect(pastedRange('nothing', diagram, 7)).toBeNull();
  });
});

describe('placing', () => {
  const view = { width: 1000, height: 800 };
  const size = { width: 380, height: 300 };
  it('sits below its link, above when the window runs out, inside the window', () => {
    expect(placeBelow({ left: 100, top: 100, bottom: 120, width: 80 }, size, view)).toEqual({
      left: 100,
      top: 128,
    });
    expect(placeBelow({ left: 900, top: 700, bottom: 720, width: 80 }, size, view)).toEqual({
      left: 612,
      top: 392,
    });
    expect(
      placeBelow({ left: 0, top: 10, bottom: 30, width: 80 }, { width: 380, height: 900 }, view)
        .left,
    ).toBe(8);
  });
  it('a chip sits above the caret, below when there is no room', () => {
    expect(
      placeAbove({ left: 50, top: 300, bottom: 320, width: 0 }, { width: 200, height: 40 }, view),
    ).toEqual({ left: 50, top: 252 });
    expect(
      placeAbove({ left: 50, top: 20, bottom: 40, width: 0 }, { width: 200, height: 40 }, view),
    ).toEqual({ left: 50, top: 48 });
  });
});

describe('the look', () => {
  it('follows the choice, else the browser', async () => {
    const { schemeOf } = await import('./start');
    expect(schemeOf('dark')).toBe('dark');
    expect(schemeOf('light')).toBe('light');
    expect(['light', 'dark']).toContain(schemeOf('system'));
  });
});
