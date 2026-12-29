import { describe, expect, it } from 'vitest';
import { loadFade } from './load-fade';

// site-editor.md "Opening a site moves nothing": what waits on the load is held unseen, then fades in whole.
describe('the load fade', () => {
  it('holds what waits unseen and out of the pointer’s reach, then fades it in, at once under reduced motion', () => {
    expect(loadFade(false)).toContain('invisible');
    expect(loadFade(false)).toContain('opacity-0');
    expect(loadFade(true)).not.toContain('invisible');
    expect(loadFade(true)).not.toContain('opacity-0');
    expect(loadFade(true)).toContain('transition-opacity');
    expect(loadFade(true)).toContain('motion-reduce:transition-none');
  });
});
