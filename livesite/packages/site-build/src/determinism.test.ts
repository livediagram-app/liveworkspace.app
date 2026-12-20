import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { bakeryInput } from './testing/build-input';

describe('the build is deterministic', () => {
  it('builds the same bytes from the same site', async () => {
    const a = await buildSite(bakeryInput());
    const b = await buildSite(bakeryInput());
    expect(a.files).toEqual(b.files);
    expect(a.manifest).toEqual(b.manifest);
  });

  it('names the stylesheet by its content, so a theme change is a new file', async () => {
    const a = await buildSite(bakeryInput());
    const input = bakeryInput();
    input.site.theme.palette.accent = '#0e7490';
    const b = await buildSite(input);
    const css = (r: typeof a) => r.files.find((f) => f.path.startsWith('_assets/site.'))!.path;
    expect(css(a)).not.toBe(css(b));
  });
});
