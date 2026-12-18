// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

// Guards the wiring in vitest.config.ts, not the library: if `setupFiles` ever drops
// `@liveworkspace/vitest-config/react-cleanup`, renders stay mounted after their test again, and work React
// schedules on the orphaned root (the Header's lazy SiteRail arriving) wakes after the jsdom teardown with no
// `window`. That failure is a load-dependent CI flake; this is the cheap deterministic version of it
// (liveworkspace/docs/specs/010-site/blueprints/site.md "Testing").
describe('DOM cleanup between tests', () => {
  it('mounts something and deliberately never unmounts it', () => {
    render(<p data-testid="leaked">still here?</p>);
    expect(document.querySelector('[data-testid="leaked"]')).not.toBeNull();
  });

  it('starts the next test with an empty page', () => {
    expect(document.body.innerHTML).toBe('');
  });
});
