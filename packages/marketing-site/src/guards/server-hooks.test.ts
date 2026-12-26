import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The product pages render these sections on the server, where calling a client hook fails the site's build and no
// other test: jsdom renders them as a browser would.
const here = fileURLToPath(new URL('../components/', import.meta.url));
const HOOK_CALL = /(?<!function )\buse[A-Z]\w*\(/;

describe('sections rendered on the server', () => {
  it("call no hook without 'use client'", () => {
    const files = readdirSync(here, { recursive: true, encoding: 'utf8' }).filter(
      (f) => f.endsWith('.tsx') && !f.includes('.test.'),
    );
    expect(files.length).toBeGreaterThan(10);
    const code = (f: string) => readFileSync(`${here}${f}`, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const calling = files.filter((f) => HOOK_CALL.test(code(f)));
    expect(calling.filter((f) => !/^\s*'use client'/.test(code(f)))).toEqual([]);
  });
});
