// Sends the browser extension to the Chrome Web Store (liveworkspace/docs/specs/024-extension/extension.md "Releases").
// Extension Release (extension-release.yml) runs it by hand; nothing runs it on a push.
//
//   node .github/scripts/extension-release.mjs version          the version to send, to $GITHUB_OUTPUT as `version`
//   node .github/scripts/extension-release.mjs upload <zip>     uploads the zip and waits for the store to take it
//   node .github/scripts/extension-release.mjs publish [--staged]   submits the upload for review
//
// It reads CHROME_WEB_STORE_KEY (a service account's JSON key), CHROME_WEB_STORE_PUBLISHER_ID and
// CHROME_WEB_STORE_ITEM_ID, and calls the store's v2 API with an access token it signs for itself (RS256 with Node's
// crypto), so it needs no dependency.

import { createSign } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const PACKAGE_JSON = join(ROOT, 'liveworkspace/apps/extension/package.json');
const API = 'https://chromewebstore.googleapis.com';
export const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
const UPLOAD_WAIT_MS = 5 * 60_000;
const UPLOAD_POLL_MS = 5_000;

const parse = (v) => v.split('.').map(Number);
const VERSION = /^\d+\.\d+\.\d+$/;

// Order of two x.y.z versions: negative, zero or positive.
export function compareVersions(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export const nextPatch = (v) => {
  const [major, minor, patch] = parse(v);
  return `${major}.${minor}.${patch + 1}`;
};

// The highest version the store holds in one revision status (live or submitted), or null.
const versionOf = (revision) =>
  (revision?.distributionChannels ?? [])
    .map((c) => c.crxVersion)
    .filter((v) => typeof v === 'string' && VERSION.test(v))
    .sort(compareVersions)
    .at(-1) ?? null;

// What the store holds, from a fetchStatus answer: the live version, what waits in review, and its state.
export function storeState(status) {
  const submitted = status.submittedItemRevisionStatus ?? null;
  return {
    live: versionOf(status.publishedItemRevisionStatus),
    waiting: submitted && submitted.state === 'PENDING_REVIEW' ? versionOf(submitted) : null,
    staged: submitted && submitted.state === 'STAGED' ? versionOf(submitted) : null,
    takenDown: status.takenDown === true,
  };
}

// The version to send: package.json's when it is ahead of everything the store has seen, else the next patch.
// Refuses while a version waits in review (the store holds one submission; sending another would replace it).
export function decide({ source, store }) {
  if (!VERSION.test(source)) throw new Error(`package.json's version "${source}" is not x.y.z`);
  if (store.takenDown)
    throw new Error('the store has taken the extension down: see the Developer Dashboard');
  if (store.waiting)
    throw new Error(
      `${store.waiting} is still waiting in review: cancel it in the Developer Dashboard to send a newer one`,
    );
  const seen = [store.live, store.staged].filter(Boolean).sort(compareVersions).at(-1) ?? null;
  if (seen === null) return { version: source, why: 'the store holds no version yet' };
  if (compareVersions(source, seen) > 0)
    return { version: source, why: `package.json is ahead of the store (${seen})` };
  return { version: nextPatch(seen), why: `the next patch after ${seen}` };
}

const base64url = (data) => Buffer.from(data).toString('base64url');

// A signed JWT asking Google's token endpoint for an access token in the store's scope (RFC 7523).
export function assertion(key, now = Math.floor(Date.now() / 1000)) {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: key.private_key_id }));
  const claims = base64url(
    JSON.stringify({
      iss: key.client_email,
      scope: SCOPE,
      aud: key.token_uri ?? 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${signer.sign(key.private_key, 'base64url')}`;
}

function env(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set: see extension.md "Releases"`);
  return value;
}

async function answer(res, what) {
  const text = await res.text();
  if (!res.ok) throw new Error(`${what} failed: ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}

async function accessToken() {
  const key = JSON.parse(env('CHROME_WEB_STORE_KEY'));
  const res = await fetch(key.token_uri ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: assertion(key),
    }),
  });
  return (await answer(res, 'Signing in to Google')).access_token;
}

function store(token) {
  const item = `publishers/${env('CHROME_WEB_STORE_PUBLISHER_ID')}/items/${env('CHROME_WEB_STORE_ITEM_ID')}`;
  const auth = { authorization: `Bearer ${token}` };
  return {
    status: async () =>
      answer(await fetch(`${API}/v2/${item}:fetchStatus`, { headers: auth }), 'Reading the store'),
    upload: async (zip) =>
      answer(
        await fetch(`${API}/upload/v2/${item}:upload`, {
          method: 'POST',
          headers: { ...auth, 'content-type': 'application/zip' },
          body: zip,
        }),
        'Uploading',
      ),
    publish: async (staged) =>
      answer(
        await fetch(`${API}/v2/${item}:publish`, {
          method: 'POST',
          headers: { ...auth, 'content-type': 'application/json' },
          body: JSON.stringify({ publishType: staged ? 'STAGED_PUBLISH' : 'DEFAULT_PUBLISH' }),
        }),
        'Submitting',
      ),
  };
}

function report(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
}

async function version() {
  const source = JSON.parse(readFileSync(PACKAGE_JSON, 'utf8')).version;
  const state = storeState(await store(await accessToken()).status());
  const { version: next, why } = decide({ source, store: state });
  report(`Version **${next}**: ${why} (live: ${state.live ?? 'none'}).`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${next}\n`);
}

async function upload(path) {
  if (!path) throw new Error('upload needs the zip');
  const api = store(await accessToken());
  let state = (await api.upload(readFileSync(path))).uploadState;
  const until = Date.now() + UPLOAD_WAIT_MS;
  while (state === 'IN_PROGRESS' && Date.now() < until) {
    await new Promise((r) => setTimeout(r, UPLOAD_POLL_MS));
    state = (await api.status()).lastAsyncUploadState;
  }
  if (state !== 'SUCCEEDED') throw new Error(`the store did not take the upload (${state})`);
  report('Uploaded.');
}

async function publish(staged) {
  const res = await store(await accessToken()).publish(staged);
  report(`Submitted${staged ? ' to be staged' : ''}: the store says **${res.state}**.`);
  for (const w of res.warningInfo?.warnings ?? [])
    report(`- Warning (${w.reason}): ${w.description}`);
}

export async function main(argv) {
  const [command, arg] = argv;
  if (command === 'version') return version();
  if (command === 'upload') return upload(arg);
  if (command === 'publish') return publish(argv.includes('--staged'));
  throw new Error('usage: extension-release.mjs version | upload <zip> | publish [--staged]');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
