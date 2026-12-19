// @vitest-environment jsdom
// The bar guard (Work Tracker 1990): which of a bar's items take a slot while showing nothing, at a phone's width or
// wider, read from the Tailwind classes as rendered.
import { afterEach, describe, expect, it } from 'vitest';
import { barItemsAt, displayAt, emptyBarSlots, showsNothingAt } from './bar-gaps';

afterEach(() => {
  document.body.innerHTML = '';
});

const bar = (html: string) => {
  document.body.innerHTML = `<div id="bar">${html}</div>`;
  return document.getElementById('bar')!;
};
const ids = (els: Element[]) => els.map((el) => el.id);

describe('displayAt', () => {
  it('reads the base class, then the width’s variant over it', () => {
    const el = bar('<span id="a" class="contents phone:hidden"></span>').firstElementChild!;
    expect(displayAt(el, 'phone')).toBe('hidden');
    expect(displayAt(el, 'wide')).toBe('contents');
    const b = bar('<span class="hidden sm:contents"></span>').firstElementChild!;
    expect(displayAt(b, 'phone')).toBe('hidden');
    expect(displayAt(b, 'wide')).toBe('contents');
    const c = bar('<span class="max-sm:hidden"></span>').firstElementChild!;
    expect(displayAt(c, 'phone')).toBe('hidden');
    expect(displayAt(c, 'wide')).toBeNull();
  });

  it('treats the hidden attribute and an empty `empty:hidden` as hidden', () => {
    expect(displayAt(bar('<span hidden></span>').firstElementChild!, 'wide')).toBe('hidden');
    expect(displayAt(bar('<div class="flex empty:hidden"></div>').firstElementChild!, 'wide')).toBe(
      'hidden',
    );
    expect(
      displayAt(bar('<div class="flex empty:hidden"><b>x</b></div>').firstElementChild!, 'wide'),
    ).toBe('flex');
  });
});

describe('showsNothingAt', () => {
  it('is true for an empty or wholly hidden element, false for text or a drawn glyph', () => {
    expect(showsNothingAt(bar('<span></span>').firstElementChild!, 'wide')).toBe(true);
    expect(showsNothingAt(bar('<span> </span>').firstElementChild!, 'wide')).toBe(true);
    expect(showsNothingAt(bar('<span>Hi</span>').firstElementChild!, 'wide')).toBe(false);
    expect(
      showsNothingAt(
        bar('<span aria-busy="true"><span>\u00a0</span></span>').firstElementChild!,
        'wide',
      ),
    ).toBe(false);
    expect(showsNothingAt(bar('<button><svg></svg></button>').firstElementChild!, 'wide')).toBe(
      false,
    );
    expect(
      showsNothingAt(
        bar('<span class="inline-flex"><button class="phone:hidden"><svg></svg></button></span>')
          .firstElementChild!,
        'phone',
      ),
    ).toBe(true);
  });
});

describe('emptyBarSlots', () => {
  it('finds a wrapper left in the row around a control hidden inside it (the Feedback slot after Settings)', () => {
    const root = bar(
      '<div class="contents sm:flex"><button id="settings"><svg></svg></button>' +
        '<span id="leak" class="inline-flex"><button class="phone:hidden"><svg></svg></button></span>' +
        '<span id="pair" class="inline-flex phone:hidden"><button><svg></svg></button></span></div>',
    );
    expect(ids(barItemsAt(root, 'phone'))).toEqual(['settings', 'leak']);
    expect(ids(emptyBarSlots(root, 'phone'))).toEqual(['leak']);
    expect(emptyBarSlots(root, 'wide')).toEqual([]);
  });

  it('passes a control hidden as a whole, its wrapper with it', () => {
    const root = bar(
      '<button id="settings"><svg></svg></button>' +
        '<span id="ok" class="contents phone:hidden"><span class="inline-flex"><button><svg></svg></button></span></span>',
    );
    expect(emptyBarSlots(root, 'phone')).toEqual([]);
    expect(ids(barItemsAt(root, 'wide'))).toEqual(['settings', '']);
  });
});
