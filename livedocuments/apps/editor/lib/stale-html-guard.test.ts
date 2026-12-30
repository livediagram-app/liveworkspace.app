import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILD_ID_HEADER } from '@livedocuments/api-schema';
import { STALE_HTML_GUARD_ATTRIBUTES, STALE_HTML_GUARD_SCRIPT } from './stale-html-guard';
import { APP_RECOVERY_FLAG, RELOAD_GUARD_KEY } from './workbench-keys';

// What this editor binds; the script itself is tested in @liveworkspace/workbench/lib/stale-html-guard.
describe('the stale HTML guard of this editor', () => {
  it('reads the build tag the layout writes, and carries this product’s header and keys', () => {
    const tag = 'livedocuments-build';
    expect(String(STALE_HTML_GUARD_SCRIPT)).toContain(`meta[name="${tag}"]`);
    expect(readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8')).toContain(tag);
    expect(Object.values(STALE_HTML_GUARD_ATTRIBUTES)).toEqual(
      expect.arrayContaining([BUILD_ID_HEADER, RELOAD_GUARD_KEY, APP_RECOVERY_FLAG]),
    );
  });
});
