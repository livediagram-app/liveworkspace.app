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

function mount() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <PanelSection title="Layout">
        <p>Gap</p>
      </PanelSection>,
    ),
  );
  return { host, root };
}

describe('a Design panel group folds from its name', () => {
  it('hides and shows its settings, and remembers the fold', () => {
    const { host, root } = mount();
    const head = host.querySelector('button')!;
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(host.textContent).toContain('Gap');
    act(() => head.click());
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(host.textContent).not.toContain('Gap');
    act(() => root.unmount());
    const again = mount();
    expect(again.host.textContent).not.toContain('Gap');
    act(() => again.host.querySelector('button')!.click());
    expect(again.host.textContent).toContain('Gap');
  });
});
