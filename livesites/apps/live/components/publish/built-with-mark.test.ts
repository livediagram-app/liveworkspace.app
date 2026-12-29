// "Built with livesites" draws the livesites prism the brand draws (docs/specs/030-site/section-library.md "Built with
// livesites"): the build keeps its own copy so it needs no brand package, and this holds the copy to the brand's.
import { describe, expect, it } from 'vitest';
import { brandMarkSvg } from '@liveworkspace/brand/svg';
import { BUILT_WITH_MARK_SOURCE, builtWithHtml, builtWithMarkFile } from '@livesites/site-build';

describe('the Built with livesites mark', () => {
  it('is the brand’s own livesites prism', () => {
    expect(BUILT_WITH_MARK_SOURCE).toBe(
      brandMarkSvg({ app: 'livesites', variant: 'compact', scheme: 'light', idPrefix: 'ls-bw-' }),
    );
  });

  it('has no style attribute or style element, for the host’s style-src', () => {
    expect(builtWithHtml()).not.toMatch(/\sstyle=|<style/);
    expect(builtWithMarkFile()).not.toMatch(/\sstyle=|<style/);
    expect(builtWithHtml()).toContain('<span class="ls-bw-m"></span>');
  });
});
