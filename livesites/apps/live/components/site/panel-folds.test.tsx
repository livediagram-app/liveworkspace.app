// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { PanelSection } from './site-ui';
import { resetPanelFoldsForTests } from './panel-folds';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = '';
  resetPanelFoldsForTests();
});

function mount(title = 'Content') {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <PanelSection title={title}>
        <p>Gap</p>
      </PanelSection>,
    ),
  );
  return { host, root };
}

describe('a Design panel group folds from its name', () => {
  const body = (host: HTMLElement) => host.querySelector('[data-panel-body]')!;
  const head = (host: HTMLElement) => host.querySelector('button')!;
  it('folds and opens, its settings kept but inert while folded, and remembers it', () => {
    const { host, root } = mount();
    expect(head(host).getAttribute('aria-expanded')).toBe('true');
    expect(body(host).hasAttribute('inert')).toBe(false);
    act(() => head(host).click());
    expect(head(host).getAttribute('aria-expanded')).toBe('false');
    expect(body(host).hasAttribute('inert')).toBe(true);
    expect(body(host).className).toContain('grid-rows-[0fr]');
    act(() => root.unmount());
    const again = mount();
    expect(head(again.host).getAttribute('aria-expanded')).toBe('false');
    act(() => head(again.host).click());
    expect(body(again.host).className).toContain('grid-rows-[1fr]');
  });

  it("keeps its settings to the card's width, however long a line inside them", () => {
    // An auto grid column grows to its content's own width, so a long truncated row would run past the panel.
    expect(body(mount().host).className).toContain('grid-cols-[minmax(0,1fr)]');
  });

  it('starts the finer settings folded and what the selection is open', () => {
    expect(head(mount('Layout').host).getAttribute('aria-expanded')).toBe('false');
    expect(head(mount('Motion').host).getAttribute('aria-expanded')).toBe('false');
    expect(head(mount('Content').host).getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps a group the person opened open, even one that starts folded', () => {
    const { host, root } = mount('Colour');
    act(() => head(host).click());
    act(() => root.unmount());
    expect(head(mount('Colour').host).getAttribute('aria-expanded')).toBe('true');
  });
});
