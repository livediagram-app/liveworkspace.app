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

// site-editor.md "Groups in containers": the chevron always ends the heading row, past any aside, and a control in the
// aside is its own press.
describe('a Design panel group’s heading row', () => {
  it('ends with its chevron after the aside, and a press on an aside button does not fold it', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    let played = 0;
    act(() =>
      root.render(
        <PanelSection
          title="Questions"
          aside={
            <button type="button" data-play onClick={() => (played += 1)}>
              Play
            </button>
          }
        >
          <p>Entrance</p>
        </PanelSection>,
      ),
    );
    const row = host.querySelector('[data-panel-section] > div')!;
    const last = row.lastElementChild!;
    expect(last.tagName.toLowerCase()).toBe('svg');
    expect(row.querySelector('[data-panel-aside]')!.nextElementSibling).toBe(last);
    act(() => host.querySelector<HTMLButtonElement>('[data-play]')!.click());
    expect(played).toBe(1);
    expect(host.querySelector('h3 button')!.getAttribute('aria-expanded')).toBe('true');
    // Anywhere else on the row folds it, the aside's own box included.
    act(() => (row.querySelector('[data-panel-aside]') as HTMLElement).click());
    expect(host.querySelector('h3 button')!.getAttribute('aria-expanded')).toBe('false');
    act(() => root.unmount());
  });
});
