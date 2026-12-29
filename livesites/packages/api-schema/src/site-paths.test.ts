import { describe, expect, it } from 'vitest';
import { sitePath } from './site-paths';

describe('sitePath', () => {
  it("is the site's page in the editor, its id encoded", () => {
    expect(sitePath('abc-123')).toBe('/site/abc-123');
    expect(sitePath('a/b c')).toBe('/site/a%2Fb%20c');
  });
});
