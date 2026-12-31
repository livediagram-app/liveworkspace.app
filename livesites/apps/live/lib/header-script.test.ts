// @vitest-environment jsdom
// A sticky header's script (docs/specs/030-site/section-library.md "A header that stays in view"): the published
// page's own (HEADER_JS) and Preview's (startHeader) close the phone menu and measure the header the same way.
import { afterEach, describe, expect, it } from 'vitest';
import { HEADER_JS, startHeader } from '@livesites/design/site';

const rect = (top: number, height: number) => () => ({ top, height }) as DOMRect;

function page(two = false) {
  document.body.innerHTML = `<header class="ls-sec ls-stick${two ? ' ls-stick-2' : ''}" style="--ls-sm:24px;margin-bottom:0px"><div class="ls-in"><nav class="ls-nav"><details class="ls-menu" open><summary>Menu</summary><div class="ls-menu-links"><a href="#s-one">One</a><a href="/two">Two</a></div></details></nav></div></header><p id="out">Out</p>`;
  const header = document.querySelector<HTMLElement>('header')!;
  header.getBoundingClientRect = rect(0, 88);
  header.querySelector('nav')!.getBoundingClientRect = rect(70, 27);
  return header;
}
const menu = () => document.querySelector<HTMLDetailsElement>('.ls-menu')!;
const press = (el: Element, type: string) =>
  el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('style');
});

const RUNS: [string, () => void][] = [
  // oxlint-disable-next-line no-eval -- the published script, run as a page runs it
  ['the published page', () => (0, eval)(HEADER_JS)],
  ['Preview', () => startHeader(document as unknown as Parameters<typeof startHeader>[0])],
];

describe.each(RUNS)('%s', (_name, run) => {
  it('closes the menu on Escape, giving the focus back, and on a press outside it', () => {
    page();
    run();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    press(menu().querySelector('a')!, 'pointerdown');
    expect(menu().open).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu().open).toBe(false);
    expect(document.activeElement).toBe(menu().querySelector('summary'));
    menu().open = true;
    press(document.getElementById('out')!, 'pointerdown');
    expect(menu().open).toBe(false);
    // Nothing open: nothing to close.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(menu().open).toBe(false);
  });

  it('measures the header once slim, and what scrolls off over a row of links', () => {
    page();
    run();
    expect(document.documentElement.style.getPropertyValue('--ls-hd')).toBe('64px');
    const two = page(true);
    run();
    expect(two.style.getPropertyValue('--ls-st')).toBe('-52px');
    expect(document.documentElement.style.getPropertyValue('--ls-hd')).toBe('12px');
  });

  it('does nothing on a page whose header scrolls away', () => {
    document.body.innerHTML = '<header class="ls-sec"></header>';
    run();
    expect(document.documentElement.getAttribute('style')).toBeNull();
  });
});

it('closes the published page’s menu on a link within the page', () => {
  page();
  // oxlint-disable-next-line no-eval -- the published script, run as a page runs it
  (0, eval)(HEADER_JS);
  menu().querySelector<HTMLElement>('a[href="#s-one"]')!.click();
  expect(menu().open).toBe(false);
});
