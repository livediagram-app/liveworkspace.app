// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { prismPalette } from './prism';
import { StaticWorkspaceMark, StaticWorkspaceWordmark } from './StaticMark';

// The liveworkspace logo with no client code (StaticMark.tsx): the not-found card draws it on the server, so the apps'
// palettes load once on every page (Work Tracker 1671).
describe('the static liveworkspace logo', () => {
  it('draws the prism at rest in the platform’s slate, light and dark', () => {
    const { container } = render(<StaticWorkspaceMark className="size-7" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('class')).toContain('size-7');
    const light = prismPalette('livediagram', 'light', PLATFORM_SITE.accent);
    const dark = prismPalette('livediagram', 'dark', PLATFORM_SITE.accent);
    const lights = [...container.querySelectorAll('stop')].map((s) =>
      s.style.getPropertyValue('--ldm-l'),
    );
    const darks = [...container.querySelectorAll('stop')].map((s) =>
      s.style.getPropertyValue('--ldm-d'),
    );
    expect(lights).toContain(light.vivid);
    expect(darks).toContain(dark.vivid);
    // Every fill names one of its own gradients.
    const ids = new Set([...container.querySelectorAll('linearGradient')].map((g) => g.id));
    for (const path of container.querySelectorAll('path')) {
      expect(ids.has(path.getAttribute('fill')!.slice(5, -1))).toBe(true);
    }
  });

  it('names liveworkspace beside it, as the live wordmark does', () => {
    const { container } = render(<StaticWorkspaceWordmark />);
    expect(container.textContent).toBe('liveworkspace');
    expect(container.querySelector('[data-logotype]')).toBeTruthy();
  });
});
