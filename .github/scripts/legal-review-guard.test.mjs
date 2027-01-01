import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  appsIn,
  bindingsIn,
  findAll,
  hostsIn,
  problemsIn,
  sectionIds,
  tablesIn,
} from './legal-review-guard.mjs';

// The legal review guard (docs/ci.md "Privacy and terms").

/** @param {Partial<Record<'apps' | 'bindings' | 'tables' | 'hosts', string[]>>} things */
const found = (things) => ({
  apps: new Set(things.apps),
  bindings: new Set(things.bindings),
  tables: new Set(things.tables),
  hosts: new Set(things.hosts),
});
const nothing = { apps: {}, bindings: {}, tables: {}, hosts: {} };

describe('what it reads', () => {
  it('the registered apps, not the addresses beside them', () => {
    const source = `  {\n    id: 'livesites.app',\n    name: 'livesites',\n    url: siteUrl('livesites.app', 'x'),\n  },`;
    assert.deepEqual(appsIn(source), ['livesites.app']);
  });

  it('a Worker’s production stores and services, not staging’s or a commented one', () => {
    const toml = `name = "x"
[[d1_databases]]
binding = "DB"
database_name = "people"
# [[r2_buckets]]
# bucket_name = "later"
[[durable_objects.bindings]]
name = "ROOM"
class_name = "Room"
[ai]
binding = "AI"
[[env.staging.d1_databases]]
database_name = "people-staging"`;
    assert.deepEqual(bindingsIn('livex/apps/api', toml), [
      'livex/apps/api: D1 people',
      'livex/apps/api: Durable Object Room',
      'livex/apps/api: AI AI',
    ]);
  });

  it('the tables left once every migration has run', () => {
    const first = 'CREATE TABLE "user" (id TEXT);\nCREATE TABLE stars (id TEXT);';
    const rebuilt =
      'CREATE TABLE aside_user AS SELECT * FROM user;\nCREATE TABLE user_next (id TEXT);\nDROP TABLE user;\nALTER TABLE user_next RENAME TO user;\nDROP TABLE stars;';
    assert.deepEqual(tablesIn([first, rebuilt]), ['user']);
    assert.deepEqual(tablesIn(['CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(x)']), [
      'pages_fts',
    ]);
  });

  it('a host that is called or loaded, never one that is only written about', () => {
    assert.deepEqual(hostsIn(`const PAY_API = 'https://api.pay.com/v1';`), ['api.pay.com']);
    assert.deepEqual(hostsIn('await fetch(`https://api.pay.com/${id}`)'), ['api.pay.com']);
    assert.deepEqual(hostsIn(`<script async src="https://cdn.stats.io/a.js">`), ['cdn.stats.io']);
    assert.deepEqual(hostsIn(`"default-src 'none'; font-src https://fonts.type.net"`), [
      'fonts.type.net',
    ]);
    assert.deepEqual(hostsIn(`// See https://docs.pay.com\n<a href="https://pay.com">Pay</a>`), []);
    assert.deepEqual(hostsIn(`const SITE_URL = 'https://www.livesites.app';`), []);
  });
});

describe('what it says', () => {
  const sections = new Set(['paying']);

  it('fails on anything new, whatever its kind', () => {
    const things = found({
      apps: ['livepets.app'],
      bindings: ['a: R2 pets'],
      tables: ['a: pets'],
      hosts: ['api.vet.com'],
    });
    assert.deepEqual(problemsIn(things, nothing, sections), [
      'new, under "apps": livepets.app',
      'new, under "bindings": a: R2 pets',
      'new, under "tables": a: pets',
      'new, under "hosts": api.vet.com',
    ]);
  });

  it('fails on an entry whose thing has gone, and on a section the page has lost', () => {
    const reviewed = { ...nothing, hosts: { paying: ['api.pay.com'], gone: ['api.vet.com'] } };
    assert.deepEqual(problemsIn(found({ hosts: ['api.vet.com'] }), reviewed, sections), [
      'gone, still under "hosts": api.pay.com',
      'no such section on the Privacy Policy: "gone" (under "hosts")',
    ]);
  });

  it('passes what is listed under a section, or under none that it needs', () => {
    const reviewed = { ...nothing, hosts: { paying: ['api.pay.com'], 'link-only': ['pay.com'] } };
    const things = found({ hosts: ['api.pay.com', 'pay.com'] });
    assert.deepEqual(problemsIn(things, reviewed, sections), []);
  });
});

describe('the repository', () => {
  it('reads each kind from its real place, so a moved file can’t empty the check', () => {
    const files = [
      'livex/apps/api/wrangler.toml',
      'livex/apps/api/migrations/0001.sql',
      'livex/apps/api/src/pay.ts',
      'livex/apps/api/src/pay.test.ts',
    ];
    /** @type {Record<string, string>} */
    const text = {
      'packages/sites/src/index.ts': `    id: 'livex.app',`,
      [files[0]]: '[[r2_buckets]]\nbucket_name = "x"',
      [files[1]]: 'CREATE TABLE pets (id TEXT);',
      [files[2]]: `const PAY_API = 'https://api.pay.com';`,
      [files[3]]: `const FAKE_API = 'https://api.fake.com';`,
    };
    const all = findAll(files, (file) => text[file] ?? '');
    assert.deepEqual([...all.apps], ['livex.app']);
    assert.deepEqual([...all.bindings], ['livex/apps/api: R2 x']);
    assert.deepEqual([...all.tables], ['livex/apps/api: pets']);
    assert.deepEqual([...all.hosts], ['api.pay.com']);
  });

  it('has a page section for every app, store, table and host today', () => {
    const script = fileURLToPath(new URL('./legal-review-guard.mjs', import.meta.url));
    execFileSync(process.execPath, [script], { stdio: 'pipe' });
  });

  it('reads section ids', () => {
    assert.deepEqual([...sectionIds([`  {\n    id: 'paying-for-pro',\n`])], ['paying-for-pro']);
  });
});
