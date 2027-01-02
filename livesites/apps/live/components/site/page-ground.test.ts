// @vitest-environment jsdom
// The ground a device's strip takes from the page's top (device-preview.md "The strip under the camera").
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageGround } from './page-ground';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

/** A page 400 wide from `html`; each element's box is its `data-box`: top, width, height. */
function page(html: string, style = 'background-color:rgb(255, 255, 255)'): Element {
  document.body.innerHTML = `<div class="ls-site" style="${style}" data-box="0,400,3000">${html}</div>`;
  for (const el of document.querySelectorAll('[data-box]')) {
    const [top, width, height] = el.getAttribute('data-box')!.split(',').map(Number);
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, width, height));
  }
  return document.querySelector('.ls-site')!;
}

describe('the page’s ground at its top', () => {
  it('is its header’s, else the page’s own', () => {
    expect(
      pageGround(
        page(
          '<header data-box="0,400,70" style="background-color:rgb(1, 2, 3)"></header><section data-box="70,400,500" style="background-color:rgb(9, 9, 9)"></section>',
        ),
      ),
    ).toBe('rgb(1, 2, 3)');
    expect(pageGround(page('<header data-box="0,400,70"></header>'))).toBe('rgb(255, 255, 255)');
    expect(pageGround(page('', ''))).toBeNull();
  });

  it('is what is right across the top, never a card set in from the edges or what is hidden', () => {
    const inner =
      '<div data-box="0,360,60" style="background-color:rgb(200, 0, 0)"></div><div data-box="0,400,0" style="background-color:rgb(0, 200, 0)"></div><div data-box="0,400,70" style="background-color:rgb(0, 0, 200)"></div>';
    expect(pageGround(page(`<header data-box="0,400,70">${inner}</header>`))).toBe(
      'rgb(0, 0, 200)',
    );
  });

  it('lays a colour seen through over what is behind it', () => {
    expect(
      pageGround(
        page(
          '<header data-box="0,400,70" style="background-color:rgba(0, 0, 0, 0.5)"></header><section data-box="0,400,500" style="background-color:rgb(9, 9, 9)"></section>',
        ),
      ),
    ).toBe('linear-gradient(rgba(0, 0, 0, 0.5),rgba(0, 0, 0, 0.5)),rgb(9, 9, 9)');
  });

  it('takes a gradient’s colour nearest the top', () => {
    const band = (angle: number) =>
      page(
        `<section data-box="0,400,500" style="background-image:linear-gradient(${angle}deg, rgb(1, 1, 1), rgb(2, 2, 2))"></section>`,
      );
    expect(pageGround(band(135))).toBe('rgb(1, 1, 1)');
    expect(pageGround(band(180))).toBe('rgb(1, 1, 1)');
    expect(pageGround(band(20))).toBe('rgb(2, 2, 2)');
  });

  it('finds a header that stays in view on a page scrolled away from it', () => {
    const el = page(
      '<header data-box="0,400,70" style="position:sticky;background-color:rgb(1, 2, 3)"></header>',
    );
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -900, 400, 3000));
    expect(pageGround(el)).toBe('rgb(1, 2, 3)');
  });
});
