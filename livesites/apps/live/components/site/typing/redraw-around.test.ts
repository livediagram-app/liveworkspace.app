// @vitest-environment jsdom
// A section drawn again round words being typed (site-editor.md "Typing goes on while others change the page").
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ANIM_IN_CLASS, ANIM_READY_CLASS, ANIM_SEEN_CLASS } from '@livesites/design/site';
import { copyAttributes, placeAround, redrawAround } from './redraw-around';

beforeEach(() => {
  document.body.innerHTML = '';
  if (!globalThis.CSS?.escape) vi.stubGlobal('CSS', { escape: (s: string) => s });
});
const el = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d.firstElementChild as HTMLElement;
};
const drawn = (html: string) => document.body.appendChild(el(html));
const never = () => false;
const words = (root: Element) => root.querySelector<HTMLElement>('[data-node="w"]')!;

describe('redrawAround', () => {
  it('leaves the same page a plain redraw gives, but for the words', () => {
    const was = drawn(
      '<section class="a" data-old="1"><i>x</i><div class="b"><em>1</em><h2 data-node="w" class="w">old</h2>tail</div></section>',
    );
    const w = words(was);
    w.textContent = 'typed';
    w.setAttribute('contenteditable', 'plaintext-only');
    const next =
      '<section class="a2" data-new="1"><b>n</b>text<div class="b2"><h2 data-node="w" class="w2" style="color: red;">new</h2><u>2</u></div><p>p</p></section>';
    const r = redrawAround(was, el(next), w, never)!;
    expect(r).toMatchObject({ words: w, moved: false });
    expect(r.drawn.el).toBe(was);
    expect(r.latest.textContent).toBe('new');
    expect(w.textContent).toBe('typed');
    w.removeAttribute('contenteditable');
    w.textContent = 'new';
    expect(was.isEqualNode(el(next))).toBe(true);
    // What is new to the page, and what it replaced, for the entrances.
    expect(r.drawn.parts!.map((p) => p.localName)).toEqual(['b', 'p', 'u']);
    expect([...r.drawn.was!.children].map((p) => p.localName).sort()).toEqual(['em', 'i']);
  });

  it('touches nothing when the words are not in the new drawing', () => {
    const was = drawn('<section><h2 data-node="w">old</h2></section>');
    const html = was.outerHTML;
    expect(redrawAround(was, el('<section><p>none</p></section>'), words(was), never)).toBeNull();
    expect(was.outerHTML).toBe(html);
  });

  it('carries the typed nodes into another element, and the element into another layout', () => {
    const was = drawn('<section><h2 data-node="w">old</h2></section>');
    const typed = words(was).firstChild!;
    const a = redrawAround(
      was,
      el('<section><p data-node="w">new</p></section>'),
      words(was),
      never,
    )!;
    expect(a).toMatchObject({ moved: true });
    expect(a.words.localName).toBe('p');
    expect(a.words.firstChild).toBe(typed);
    expect(a.latest.textContent).toBe('new');
    const b = redrawAround(
      was,
      el('<section><div><p data-node="w" class="n">newer</p></div></section>'),
      a.words,
      never,
    )!;
    expect(b).toMatchObject({ words: a.words, moved: true });
    expect(was.isConnected).toBe(false);
    expect(document.body.innerHTML).toBe(
      '<section><div><p data-node="w" class="n">old</p></div></section>',
    );
  });

  it('follows the words into parts built anew, and not when one of several alike went', () => {
    const says = (e: Element) => e.textContent === 'More';
    const cards = (ids: string[]) =>
      `<section>${ids.map((i) => `<div data-node="c${i}"><a data-node="${i}">More</a></div>`).join('')}</section>`;
    const was = drawn(cards(['a', 'w', 'b']));
    const w = words(was);
    w.textContent = 'typed';
    const html = was.outerHTML;
    expect(redrawAround(was, el(cards(['a', 'b'])), w, says)).toBeNull();
    expect(was.outerHTML).toBe(html);
    expect(redrawAround(was, el(cards(['x', 'y', 'z'])), w, says)!.words).toBe(w);
    expect([...was.querySelectorAll('a')].map((a) => [a.dataset.node, a.textContent])).toEqual([
      ['x', 'More'],
      ['y', 'typed'],
      ['z', 'More'],
    ]);
  });

  it('never hides the words behind an entrance they or what holds them were just given', () => {
    const was = drawn('<section><div><h2 data-node="w">old</h2></div></section>');
    redrawAround(
      was,
      el(
        '<section data-anim="rise"><div><h2 data-node="w" data-anim="fade">n</h2></div></section>',
      ),
      words(was),
      never,
    );
    expect(was.classList.contains(ANIM_SEEN_CLASS)).toBe(true);
    expect(words(was).classList.contains(ANIM_SEEN_CLASS)).toBe(true);
  });
});

describe('copyAttributes', () => {
  it('keeps what the canvas itself put there', () => {
    const a = el(
      `<div class="x ${ANIM_IN_CLASS} ${ANIM_READY_CLASS}" contenteditable="true"></div>`,
    );
    copyAttributes(a, el('<div class="y" lang="fr"></div>'));
    expect(a.outerHTML).toBe(
      `<div class="y ${ANIM_IN_CLASS} ${ANIM_READY_CLASS}" contenteditable="true" lang="fr"></div>`,
    );
  });
});

describe('placeAround', () => {
  it('puts every order right without ever taking the kept one out', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const orders = [
      ['a', 'b', 'c', 'd'],
      ['d', 'c', 'b', 'a'],
      ['c', 'a', 'd'],
      ['c'],
      ['e', 'b', 'c', 'f'],
    ];
    for (const order of orders) {
      const root = el(`<div>${ids.map((i) => `<p id="${i}"></p>`).join('')}</div>`);
      const keep = root.querySelector('#c')!;
      const watch = new MutationObserver(() => {});
      watch.observe(root, { childList: true });
      placeAround(
        root,
        order.map((i) => root.querySelector(`#${i}`) ?? el(`<p id="${i}"></p>`)),
        keep,
      );
      expect([...root.children].map((c) => c.id)).toEqual(order);
      const out = watch.takeRecords().flatMap((m) => [...m.removedNodes]);
      expect(out).not.toContain(keep);
    }
  });
});
