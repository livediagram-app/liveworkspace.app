// @vitest-environment jsdom
// What stands at a phone's top and foot while a person's page scrolls (screens.md "On a phone").
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FULL, onPhone, onScreen, wide } from '@/test/on-screen';
import { Banner, SlimBanner } from './Banner';
import { ComposerBar } from './Composer';
import { PhoneBar } from './PhoneBar';

afterEach(() => vi.unstubAllGlobals());
const bar = () => document.querySelector<HTMLElement>('[data-phone-bar]')!;

describe('the action bar', () => {
  it('is one solid bar flush on the foot, with no card, gap or shadow of its own', () => {
    onPhone();
    onScreen(<ComposerBar />, { file: FULL });
    const words = bar().className.split(' ');
    for (const word of ['sticky', 'bottom-0', 'bg-card', 'border-t']) expect(words).toContain(word);
    expect(bar().className).not.toMatch(/rounded|pointer-events-none|bg-transparent/);
    // No shadow but the pixel of its own colour that closes a half-pixel gap.
    expect(bar().className.match(/shadow-\S+/g)).toEqual(['shadow-[0_1px_0_var(--card)]']);
    expect(bar().querySelector('[class*=shadow]')).toBeNull();
    expect(bar().contains(screen.getByRole('button', { name: 'Log Catchup' }))).toBe(true);
  });

  it('is out of the way while the keyboard is up, and not for a pinch', () => {
    const view = Object.assign(new EventTarget(), { height: 664, scale: 1 });
    vi.stubGlobal('visualViewport', view);
    vi.stubGlobal('innerHeight', 664);
    render(<PhoneBar>Save</PhoneBar>);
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
