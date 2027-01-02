// @vitest-environment jsdom
// What stands at a phone's top and foot while a person's page scrolls (screens.md "On a phone").
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { writeLocalStorageValue } from '@liveworkspace/workbench/hooks/ui/useLocalStorageValue';
import { Profiler } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FULL, onPhone, onScreen, wide } from '@/test/on-screen';
import { Banner, SlimBanner } from './Banner';
import { ComposerBar } from './Composer';
import { PhoneBar } from './PhoneBar';

afterEach(() => {
  vi.unstubAllGlobals();
  writeLocalStorageValue('livemanage:v1:action-bar', 'whole');
});
const bar = () => document.querySelector<HTMLElement>('[data-phone-bar]')!;
const whole = () => bar().firstElementChild as HTMLElement;
const SMALL = { icon: null, word: 'Add', width: 88 };

describe('the action bar', () => {
  it('is one solid bar flush on the foot, with no card, gap or shadow of its own', () => {
    onPhone();
    onScreen(<ComposerBar />, { file: FULL });
    for (const word of ['sticky', 'bottom-0']) expect(bar().className.split(' ')).toContain(word);
    for (const word of ['bg-card', 'border-t'])
      expect(whole().className.split(' ')).toContain(word);
    expect(whole().className).not.toMatch(/rounded|pointer-events-none|bg-transparent/);
    // No shadow but the pixel of its own colour that closes a half-pixel gap.
    expect(whole().className.match(/shadow-\S+/g)).toEqual(['shadow-[0_1px_0_var(--card)]']);
    expect(whole().querySelector('[class*=shadow]')).toBeNull();
    expect(bar().contains(screen.getByRole('button', { name: 'Log Catchup' }))).toBe(true);
  });

  it('is out of the way while the keyboard is up, and not for a pinch', () => {
    const view = Object.assign(new EventTarget(), { height: 664, scale: 1 });
    vi.stubGlobal('visualViewport', view);
    vi.stubGlobal('innerHeight', 664);
    render(<PhoneBar small={SMALL}>Save</PhoneBar>);
    const size = (height: number, scale = 1) =>
      act(() => {
        Object.assign(view, { height, scale });
        view.dispatchEvent(new Event('resize'));
      });
    expect(bar().className).not.toContain('invisible');
    size(360);
    expect(bar().className).toContain('invisible');
    size(664);
    expect(bar().className).not.toContain('invisible');
    size(332, 2);
    expect(bar().className).not.toContain('invisible');
    // Safari's own toolbar coming and going is no keyboard.
    size(600);
    expect(bar().className).not.toContain('invisible');
  });
});

describe('making the action bar small', () => {
  const fold = () => screen.getByRole('button', { name: 'Collapse Actions' });
  const unfold = () => screen.getByRole('button', { name: /Expand Actions$/ });

  it('starts whole, with the way to fold it at the far left', () => {
    onPhone();
    onScreen(<ComposerBar />, { file: FULL });
    expect(bar().dataset.phoneBar).toBe('whole');
    expect(whole().firstElementChild).toBe(fold());
    expect(fold().getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(fold().getAttribute('aria-controls')!)).toBe(whole());
    // The small one is there for the change, and out of reach.
    expect(unfold().hasAttribute('inert')).toBe(true);
  });

  it('folds to one button that says what it holds, and opens again from it, doing nothing else', () => {
    onPhone();
    const page = onScreen(<ComposerBar />, { file: FULL });
    fireEvent.click(fold());
    expect(bar().dataset.phoneBar).toBe('small');
    expect(whole().hasAttribute('inert')).toBe(true);
    expect(unfold().hasAttribute('inert')).toBe(false);
    expect(unfold().textContent).toBe('Add');
    expect(unfold().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(unfold());
    fireEvent.click(unfold());
    expect(bar().dataset.phoneBar).toBe('whole');
    expect(document.activeElement).toBe(fold());
    expect(page.opened).toEqual([]);
  });

  it('is remembered on this device, for every bar, from the first time one is drawn', () => {
    onPhone();
    onScreen(<ComposerBar />, { file: FULL });
    fireEvent.click(fold());
    expect(localStorage.getItem('livemanage:v1:action-bar')).toBe('small');
    cleanup();
    const drawn: (string | undefined)[] = [];
    render(
      <Profiler id="p" onRender={() => drawn.push(bar()?.dataset.phoneBar)}>
        <PhoneBar small={{ ...SMALL, word: 'Review' }}>Complete Review</PhoneBar>
      </Profiler>,
    );
    expect(drawn.every((way) => way !== 'whole')).toBe(true);
    expect(bar().dataset.phoneBar).toBe('small');
    expect(unfold().textContent).toBe('Review');
    // It took no focus from anything: nobody pressed it here.
    expect(document.activeElement).toBe(document.body);
  });
});

describe.each([
  ['the Timeline’s', <Banner key="b" band="phone" />],
  ['every other view’s', <SlimBanner key="s" />],
])('%s banner', (_, banner) => {
  const inPage = (onRender = () => {}) =>
    onScreen(
      <main>
        <Profiler id="p" onRender={onRender}>
          {banner}
        </Profiler>
      </main>,
      { file: FULL },
    );
  const scrollTo = (top: number) => {
    const page = screen.getByRole('main');
    Object.defineProperty(page, 'scrollTop', { value: top, configurable: true });
    fireEvent.scroll(page);
  };

  it('scrolls away on a phone, and no scroll draws it again', () => {
    onPhone();
    const drawn = vi.fn();
    inPage(drawn);
    const hero = screen.getByRole('region', { name: 'Priya Nair' });
    expect(hero.className).toContain('phone:relative');
    expect(hero.className).toContain('phone:top-0');
    const before = drawn.mock.calls.length;
    scrollTo(600);
    expect(hero.dataset.lifted).toBe('false');
    expect(drawn.mock.calls.length).toBe(before);
  });

  it('stays at the top on a computer, lifted once the page is under it', () => {
    wide(1300);
    inPage();
    const hero = screen.getByRole('region', { name: 'Priya Nair' });
    expect(hero.className.split(' ')).toContain('sticky');
    scrollTo(600);
    expect(hero.dataset.lifted).toBe('true');
  });
});
