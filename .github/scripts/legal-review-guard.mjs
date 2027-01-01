// The legal review guard (docs/ci.md "Privacy and terms", liveworkspace/docs/specs/010-site/site.md "Keeping them
// true"): a new app, a new place data is stored, or a new company it is sent to can't ship until someone has looked at
// the Privacy Policy and the Terms of Use. It reads the real lists from the repository:
//
//   apps      the registered apps (packages/sites/src/index.ts)
//   bindings  each deployed Worker's stores and services (every wrangler.toml: D1, R2, KV, Durable Objects, queues,
//             AI, images, email)
//   tables    each database's tables, D1's (migrations) and the Durable Objects' (`CREATE TABLE` in a Worker's source)
//   hosts     the outside addresses code loads or calls (a constant, a fetch, a tag or a CSP that names one)
//
// and fails when one is missing from legal-review.json, naming the pages to review. That file says, for each, which
// section of the Privacy Policy covers it (`not-personal` for the machinery's own records, `link-only` for an
// address people are only linked to), and the section must still be on the page. An entry whose thing has gone fails
// too, so the list stays true.
//
//   node .github/scripts/legal-review-guard.mjs
//
// It takes the tracked files from the index (`git ls-files`), so it reads no build output.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const REVIEWED = '.github/scripts/legal-review.json';
const APPS = 'packages/sites/src/index.ts';
const PRIVACY = 'liveworkspace/apps/site/app/privacy/';
const TERMS = 'liveworkspace/apps/site/app/terms/page.tsx';

/** What a thing may be listed under instead of a section of the Privacy Policy. */
export const NO_SECTION = ['not-personal', 'link-only'];

/** The four lists, as legal-review.json names them. */
export const KINDS = /** @type {const} */ (['apps', 'bindings', 'tables', 'hosts']);
/** @typedef {(typeof KINDS)[number]} Kind */
/** @typedef {Record<Kind, Set<string>>} Found */
/** @typedef {Record<Kind, Record<string, string[]>>} Reviewed section to the things it covers */

// A deployed Worker's config is its app's own; the ones under test/ and scripts/ deploy nothing.
const WRANGLER = /^live[a-z]+\/apps\/[a-z-]+\/wrangler\.toml$/;
const SOURCE = /^(?:live[a-z]+\/(?:apps|packages)|packages)\/.+(?:\.(?:ts|tsx|sql)|\/_headers)$/;
// Nothing here runs for a visitor: tests and their helpers, the help centre and the blog (words with links in them),
// template content, licence texts, the old app's move (apps/migrate) and generated files.
const NOT_RUN =
  /\.(?:test|spec|stories)\.|[./-]test(?:s|ing|-kit)?[./-]|\/(?:test-[^/]+|fake-[^/]+|[^/]*-suite)(?:\.|\/)|\/(?:e2e|docs|scripts|templates|licences|comparisons|blog|generated|help)\/|\/apps\/migrate\/|\.generated\./;

const HOST = String.raw`https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)`;
const CONTACTS = [
  // const STRIPE_API = 'https://api.stripe.com/v1'
  new RegExp(String.raw`\b[A-Z][A-Z0-9_]*(?:\s*:\s*[\w<>, |]+)?\s*=\s*[\x60'"]${HOST}`, 'g'),
  // fetch('https://...'), new URL('https://...'), new Request('https://...')
  new RegExp(String.raw`\b(?:fetch|URL|Request)\(\s*[\x60'"]${HOST}`, 'g'),
  // <script src="https://...">, <link href="https://...">, an image, a frame, a player
  new RegExp(
    String.raw`<(?:link|script|img|iframe|video|audio|source)\b[^>]*?(?:src|href)=["'{\x60]+${HOST}`,
    'g',
  ),
  // embedUrl: 'https://...', src = 'https://...'
  new RegExp(String.raw`\b(?:embedUrl|src|origin)\s*[:=]\s*[\x60'"]${HOST}`, 'g'),
  // return 'https://i.ytimg.com/...'
  new RegExp(String.raw`\breturn\s+[\x60'"]${HOST}`, 'g'),
];
const POLICY = /\b(?:default|script|style|font|img|media|frame|connect|worker)-src [^;\n]*/g;
// Our own sites, and names that reach no one (a service binding's, an example's).
const OURS =
  /(?:^|\.)live(?:workspace|diagram|planner|documents|design|huddle|knowledge|sites|people)\.app$|\.(?:internal|invalid|example|test|localhost)$|(?:^|\.)example\.(?:com|org|net)$|^[\d.]+$/;

/**
 * The registered apps, by id.
 * @param {string} source packages/sites/src/index.ts
 */
export function appsIn(source) {
  return [...source.matchAll(/^ {4}id: '([a-z]+\.app)'/gm)].map((m) => m[1]);
}

const BINDINGS = {
  d1_databases: ['D1', 'database_name'],
  r2_buckets: ['R2', 'bucket_name'],
  kv_namespaces: ['KV', 'binding'],
  'durable_objects.bindings': ['Durable Object', 'class_name'],
  'queues.producers': ['Queue', 'queue'],
  vectorize: ['Vectorize', 'index_name'],
  hyperdrive: ['Hyperdrive', 'binding'],
  analytics_engine_datasets: ['Analytics Engine', 'binding'],
  send_email: ['Email', 'name'],
  ai: ['AI', 'binding'],
  images: ['Images', 'binding'],
  browser: ['Browser', 'binding'],
};

/**
 * A Worker's production stores and services, as `<worker>: <kind> <name>`. Staging's are the same under other names.
 * @param {string} worker its folder, such as `livesites/apps/api`
 * @param {string} toml
 */
export function bindingsIn(worker, toml) {
  const found = [];
  let table = '';
  for (const line of toml.split('\n')) {
    const header = /^\s*\[\[?\s*([\w.]+)\s*\]\]?/.exec(line);
    if (header) table = header[1];
    const [kind, key] = BINDINGS[/** @type {keyof typeof BINDINGS} */ (table)] ?? [];
    if (!kind || header) continue;
    const value = new RegExp(String.raw`^\s*${key}\s*=\s*"([^"]+)"`).exec(line)?.[1];
    if (value) found.push(`${worker}: ${kind} ${value}`);
  }
  return found;
}

const TABLE_CHANGES =
  /\bCREATE (?:VIRTUAL )?TABLE (?:IF NOT EXISTS )?["\x60]?([a-z_]\w*)["\x60]?\s*(?:\(|USING\b)|\bDROP TABLE (?:IF EXISTS )?["\x60]?([a-z_]\w*)|\bALTER TABLE ["\x60]?([a-z_]\w*)["\x60]? RENAME TO ["\x60]?([a-z_]\w*)/gi;

/**
 * The tables left once every file's changes have run, in order, less the copies a migration sets aside (`aside_x`).
 * @param {string[]} sources one database's migrations or schema files, in the order they run
 */
export function tablesIn(sources) {
  const tables = new Set();
  for (const source of sources)
    for (const [, made, dropped, from, to] of source.matchAll(TABLE_CHANGES)) {
      if (made) tables.add(made);
      tables.delete(dropped ?? from);
      if (to) tables.add(to);
    }
  return [...tables].filter((name) => !name.startsWith('aside_'));
}

/**
 * The outside hosts a file loads from or calls.
 * @param {string} source
 */
export function hostsIn(source) {
  if (!source.includes('https://')) return [];
  const found = new Set();
  for (const pattern of CONTACTS) for (const m of source.matchAll(pattern)) found.add(m[1]);
  for (const [policy] of source.matchAll(POLICY))
    for (const m of policy.matchAll(new RegExp(HOST, 'g'))) found.add(m[1]);
  return [...found].filter((host) => !OURS.test(host));
}

/** The app or package a path is in: `livesites/apps/api`, `packages/ai`. @param {string} file */
const homeOf = (file) => /^(?:packages\/[^/]+|[^/]+\/[^/]+\/[^/]+)/.exec(file)?.[0] ?? file;

/**
 * Everything of each kind in the repository.
 * @param {string[]} files tracked paths
 * @param {(file: string) => string} read
 * @returns {Found}
 */
export function findAll(files, read) {
  /** @type {Found} */
  const found = {
    apps: new Set(appsIn(read(APPS))),
    bindings: new Set(),
    tables: new Set(),
    hosts: new Set(),
  };
  /** @type {Map<string, string[]>} */
  const schemas = new Map();
  for (const file of [...files].sort()) {
    if (WRANGLER.test(file))
      for (const b of bindingsIn(path.posix.dirname(file), read(file))) found.bindings.add(b);
    if (!SOURCE.test(file) || NOT_RUN.test(file)) continue;
    const source = read(file);
    if (/\bTABLE\b/i.test(source)) {
      const home = homeOf(file);
      schemas.set(home, [...(schemas.get(home) ?? []), source]);
    }
    for (const h of hostsIn(source)) found.hosts.add(h);
  }
  for (const [home, sources] of schemas)
    for (const t of tablesIn(sources)) found.tables.add(`${home}: ${t}`);
  return found;
}

/**
 * What is wrong: things nobody has reviewed, entries for things that have gone, and sections the page no longer has.
 * @param {Found} found
 * @param {Reviewed} reviewed
 * @param {ReadonlySet<string>} sections the Privacy Policy's section ids
 * @returns {string[]}
 */
export function problemsIn(found, reviewed, sections) {
  const problems = [];
  for (const kind of KINDS) {
    const listed = new Set(Object.values(reviewed[kind]).flat());
    for (const thing of [...found[kind]].sort())
      if (!listed.has(thing)) problems.push(`new, under "${kind}": ${thing}`);
    for (const thing of [...listed].sort())
      if (!found[kind].has(thing)) problems.push(`gone, still under "${kind}": ${thing}`);
    for (const section of Object.keys(reviewed[kind]))
      if (!NO_SECTION.includes(section) && !sections.has(section))
        problems.push(`no such section on the Privacy Policy: "${section}" (under "${kind}")`);
  }
  return problems;
}

/** The section ids in the Privacy Policy's source. @param {string[]} sources */
export const sectionIds = (sources) =>
  new Set(sources.flatMap((s) => [...s.matchAll(/^\s*id: '([a-z0-9-]+)'/gm)].map((m) => m[1])));

function main() {
  const files = execFileSync('git', ['ls-files', '-z'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);
  const read = (/** @type {string} */ file) => {
    try {
      return readFileSync(path.join(ROOT, file), 'utf8');
    } catch {
      // Deleted in the working tree but still in the index: nothing to read.
      return '';
    }
  };
  const sections = sectionIds(files.filter((f) => f.startsWith(PRIVACY)).map(read));
  const problems = problemsIn(findAll(files, read), JSON.parse(read(REVIEWED)), sections);
  if (problems.length === 0) return;
  console.error(
    'What the apps store or send has changed (docs/ci.md "Privacy and terms"):\n' +
      problems.map((p) => `  ${p}`).join('\n') +
      `\n\nFor each new one: read the Privacy Policy (${PRIVACY}) and the Terms of Use (${TERMS}), say there what is` +
      '\nkept or sent, for how long and why, and change LEGAL_UPDATED (liveworkspace/apps/site/lib/legal.ts) if the' +
      `\nwords change. Then list it in ${REVIEWED} under the section that covers it, or under` +
      '\n"not-personal" (the machinery\'s own records: ids and states, nothing about a person) or "link-only" (an address people are only linked to).' +
      '\nFor each that has gone: take out what the pages say about it, then its entry.',
  );
  process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
