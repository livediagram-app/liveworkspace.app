// A team's logo and the store that reads it load in their own chunk (brand-kit.md "A team's logo is its icon",
// one-explorer.md "Cost and performance"): a static import of either from the sidebar, the rail or the teams context
// put them back in /explorer's first load and over its budget (PR #2655); this test fails on that.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(__dirname, path), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);

describe('the team logo’s chunk', () => {
  it.each([
    ['../explorer/Sidebar.tsx', '../teams/'],
    ['../explorer/SidebarRow.tsx', '../teams/'],
    ['../panel/Rail.tsx', '../teams/'],
    ['./context.tsx', './'],
    ['./lazy-team-logo.tsx', './'],
  ])('%s imports neither TeamLogo nor team-logos statically', (file, at) => {
    const imports = staticImports(read(file));
    expect(imports).not.toContain(`${at}TeamLogo`);
    expect(imports).not.toContain(`${at}team-logos`);
  });

  it('is loaded by import()', () => {
    expect(read('./lazy-team-logo.tsx')).toContain("import('./TeamLogo')");
    expect(read('./context.tsx')).toContain("import('./team-logos')");
  });
});
