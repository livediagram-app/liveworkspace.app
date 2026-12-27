import { describe, expect, it } from 'vitest';
import { HELP_SCOPES } from '@liveworkspace/help-registry';
import { categoriesFor } from '@liveworkspace/help-registry/catalogue';
import { SUPPORT_SLUGS, supportCopy } from './support-copy';

// A support landing with no copy builds as the not-found page (lib/landings.tsx), while the home, the header and the
// articles under it still link to it. So a scope has copy for exactly the support categories it shows.
describe.each(HELP_SCOPES)('the support landings of %s', (scope) => {
  it('has copy for every category the scope shows, and no other', () => {
    const shown = new Set<string>(categoriesFor(scope).map((c) => c.slug));
    expect(SUPPORT_SLUGS.filter((slug) => supportCopy(scope, slug))).toEqual(
      SUPPORT_SLUGS.filter((slug) => shown.has(slug)),
    );
  });
});
