import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cliHashTarget } from '@/components/tool-page/CliHashRedirect';

// Extension and CLI was one page at /tools (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web
// Extension", "The old address"). Its address redirects permanently to Web Extension, which sends the old #cli on to
// Build with CLI.
const rules = readFileSync(fileURLToPath(new URL('../public/_redirects', import.meta.url)), 'utf8')
  .split('\n')
  .filter((line) => line.trim() && !line.startsWith('#'))
  .map((line) => line.trim().split(/\s+/));

describe('the old /tools address', () => {
  it.each(['/tools', '/tools/'])('%s goes to /extension, permanently', (from) => {
    expect(rules.find(([source]) => source === from)).toEqual([from, '/extension', '301']);
  });

  it('is named by those two rules alone', () => {
    expect(rules.filter(([source]) => source?.startsWith('/tools'))).toHaveLength(2);
  });

  it('sends #cli on to /cli and leaves every other address on the page', () => {
    expect(cliHashTarget('#cli')).toBe('/cli');
    expect(cliHashTarget('')).toBeNull();
    expect(cliHashTarget('#extension')).toBeNull();
    expect(cliHashTarget('#start')).toBeNull();
  });
});
