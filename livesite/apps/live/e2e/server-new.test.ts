import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A guest's own /new keeps the new design Offline (docs/specs/006-design/save-locations.md), where the index has no
// item, so a spec that then reads or writes it through the api fails on `grant on <id>: 404`. The fixtures that make a
// site for a spec (startSite, serverNewUrl) reach /new on the server (docs/specs/003-system-architecture/e2e-smoke.md).

const dir = import.meta.dirname;
const read = (name: string) => readFileSync(join(dir, name), 'utf8');
// `page.goto('/new…')` with a plain address: the guest's own create.
const PLAIN_NEW = /\.goto\(\s*['`]\/new\b/;

describe('the fixtures’ new sites', () => {
  it('are made on the server, never with a guest’s plain /new', () => {
    expect(read('fixtures.ts')).not.toMatch(PLAIN_NEW);
  });
});
