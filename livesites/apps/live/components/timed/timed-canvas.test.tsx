// @vitest-environment jsdom
// Picking a part by pressing it, and what the canvas shows of what is up (docs/specs/040-publishing/timed-changes.md
// "Picking a part", "What people see"): on a page's own document, with the keyboard as with the pointer.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSiteTheme, layParts, type Site } from '@livesites/design/site';
import { previewPage } from '@livesites/site-build';
import { coveredEdits } from './covered';
import { wirePicking, type PickHandlers } from './pick-page';
import { noticeElement, noticeRuleAt, timedCss, timedMarks } from './timed-marks';
import { change } from './timed-testing';

const site = (words = 'Tuesday to Sunday'): Site => ({
  v: 1,
  settings: { name: 'Bakery' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [
    {
      id: 's1',
      pageId: 'home',
      kind: 'contact',
      root: {
        id: 'r1',
        type: 'section',
        props: {},
        children: [
          { id: 't1', type: 'text', props: { text: words } },
          {
            id: 'b1',
            type: 'button',
            props: { text: 'See the Menu', link: { kind: 'url', url: 'https://x.com' } },
          },
          { id: 'f1', type: 'field', props: { text: 'Email' } },
        ],
      },
    },
  ],
});

function page(picking = true) {
  const doc = new DOMParser().parseFromString(
    previewPage(site(), 'home', { pageHref: () => '#' }).html,
    'text/html',
  );
  const onPick = vi.fn();
  const onStop = vi.fn();
  const now: { current: PickHandlers } = { current: { site: site(), picking, onPick, onStop } };
  wirePicking(doc, now);
  const at = (node: string) => doc.querySelector(`[data-node="${node}"]`)!;
  const key = (k: string, shiftKey = false) =>
    doc.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, shiftKey, cancelable: true, bubbles: true }),
    );
  return {
    doc,
    now,
    onPick,
    onStop,
    at,
    key,
    label: () => doc.querySelector('.ls-pick-name')?.textContent,
  };
}
afterEach(() => vi.restoreAllMocks());

describe('pressing a part', () => {
  it('names what is under the pointer, and picks it without following its link', () => {
    const p = page();
    p.at('b1').dispatchEvent(new Event('pointerover', { bubbles: true }));
    expect(p.label()).toBe('Button · See the Menu');
    const press = new MouseEvent('click', { bubbles: true, cancelable: true });
    p.at('b1').dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    expect(p.onPick).toHaveBeenCalledWith({
      ok: true,
      part: expect.objectContaining({ nodeId: 'b1', fields: ['text', 'link'] }),
    });
  });

  it('says why a form’s field can’t be picked', () => {
    const p = page();
    p.at('f1').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(p.label()).toMatch(/form’s fields/);
    expect(p.onPick).toHaveBeenCalledWith({ ok: false, why: expect.any(String) });
  });

  it('moves with Tab, picks with Enter, stops with Escape, and is still while nothing is picked', () => {
    const p = page();
    p.key('Tab');
    expect(p.label()).toBe('Words · Tuesday to Sunday');
    p.key('Tab');
    expect(p.label()).toBe('Button · See the Menu');
    p.key('Enter');
    expect(p.onPick).toHaveBeenCalledWith({
      ok: true,
      part: expect.objectContaining({ nodeId: 'b1' }),
    });
    p.key('Escape');
    expect(p.onStop).toHaveBeenCalled();
    const still = page(false);
    still.at('t1').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(still.onPick).not.toHaveBeenCalled();
  });
});

describe('the canvas', () => {
  it('shows the notice as its own bar, and a tag on the part it covers, never its words', () => {
    const marks = timedMarks(
      site(),
      [change({ until: Date.parse('2026-12-20T07:00:00Z') })],
      'en-GB',
    )!;
    expect(marks.tags).toEqual([
      { node: 't1', words: 'Showing “Closed for Christmas” until 20 Dec' },
    ]);
    const bar = noticeElement(null, marks)!;
    expect(bar.el.textContent).toBe('We’re closed.');
    expect(noticeElement(bar, marks)).toBe(bar);
    expect(noticeRuleAt({ composedPath: () => [bar.el.firstElementChild!, bar.el] })).toBe('r1');
    expect(timedCss(marks)).toContain('content:"Showing “Closed for Christmas” until 20 Dec"');
    expect(timedMarks(site(), [change({ state: 'coming' })])).toBeNull();
  });

  it('can’t be broken out of by the words in a tag', () => {
    const marks = { notice: null, tags: [{ node: 't1', words: 'a"}*{display:none}\\' }] };
    expect(timedCss(marks)).toContain('content:"a\\"}*{display:none}\\\\"');
  });
});

describe('words edited under a change', () => {
  it('are found once they differ from what was published, and not when they say the same', () => {
    expect(coveredEdits(site(), [change()])).toEqual([]);
    expect(coveredEdits(site('Closed for Christmas'), [change()])).toEqual([]);
    expect(coveredEdits(site('Every day'), [change()])).toMatchObject([
      {
        key: 's1/t1/text',
        before: 'Tuesday to Sunday',
        showing: 'Closed for Christmas',
        yours: 'Every day',
      },
    ]);
    const mine = change();
    mine.parts[1]!.mine = true;
    expect(coveredEdits(site('Every day'), [mine])).toEqual([]);
    expect(coveredEdits(site('Every day'), [change({ state: 'down' })])).toEqual([]);
  });

  it('leaves the draft itself as it is', () => {
    const draft = site();
    layParts(draft, [
      { kind: 'part', target: { sectionId: 's1', nodeId: 't1', field: 'text' }, now: 'Closed' },
    ]);
    expect(draft).toEqual(site());
  });
});
