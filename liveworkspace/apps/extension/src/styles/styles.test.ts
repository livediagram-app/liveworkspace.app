// The stylesheets' imports come first: CSS drops an @import that follows any other rule, so look.css (the theme, the
// dark variant, the brand ramp) placed after an @source vanished from every page without a build error.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const sheet = (name: string) =>
  readFileSync(resolve(__dirname, name), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

describe.each(['base.css', 'newtab.css'])('%s', (name) => {
  it('imports the shared look, with every import before any other rule', () => {
    const lines = sheet(name);
    const firstOther = lines.findIndex((l) => !l.startsWith('@import'));
    const lastImport = lines.findLastIndex((l) => l.startsWith('@import'));
    expect(lines).toContain("@import './look.css';");
    expect(lastImport).toBeLessThan(firstOther);
  });
});
