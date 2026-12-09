import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  PACKAGE_JSON,
  SCOPE,
  assertion,
  compareVersions,
  decide,
  nextPatch,
  storeState,
} from './extension-release.mjs';

const channel = (crxVersion) => ({ distributionChannels: [{ deployPercentage: 100, crxVersion }] });
const store = (over = {}) => ({
  live: null,
  waiting: null,
  staged: null,
  takenDown: false,
  ...over,
});

test('orders versions and steps the patch', () => {
  assert.ok(compareVersions('0.2.0', '0.1.9') > 0);
  assert.ok(compareVersions('0.2.0', '0.10.0') < 0);
  assert.equal(nextPatch('0.1.9'), '0.1.10');
});

test("reads the store's live, waiting and staged versions", () => {
  assert.deepEqual(
    storeState({
      publishedItemRevisionStatus: { state: 'PUBLISHED', ...channel('0.1.3') },
      submittedItemRevisionStatus: { state: 'PENDING_REVIEW', ...channel('0.1.4') },
    }),
    store({ live: '0.1.3', waiting: '0.1.4' }),
  );
  assert.deepEqual(
    storeState({ submittedItemRevisionStatus: { state: 'STAGED', ...channel('0.2.0') } }),
    store({ staged: '0.2.0' }),
  );
  assert.deepEqual(storeState({ takenDown: true }), store({ takenDown: true }));
});

test("sends package.json's version when it is ahead, else the store's next patch", () => {
  assert.equal(decide({ source: '0.1.0', store: store() }).version, '0.1.0');
  assert.equal(decide({ source: '0.2.0', store: store({ live: '0.1.7' }) }).version, '0.2.0');
  assert.equal(decide({ source: '0.1.0', store: store({ live: '0.1.7' }) }).version, '0.1.8');
  // A staged version counts as seen: the store refuses it again.
  assert.equal(
    decide({ source: '0.1.0', store: store({ live: '0.1.7', staged: '0.1.8' }) }).version,
    '0.1.9',
  );
});

test('stops while a version waits in review, or when the item is taken down', () => {
  assert.throws(
    () => decide({ source: '0.1.0', store: store({ live: '0.1.1', waiting: '0.1.2' }) }),
    /waiting in review/,
  );
  assert.throws(
    () => decide({ source: '0.1.0', store: store({ takenDown: true }) }),
    /taken the extension down/,
  );
  assert.throws(() => decide({ source: 'next', store: store() }), /not x\.y\.z/);
});

test("signs a JWT for the store's scope that the key's public half verifies", () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const key = {
    client_email: 'release@project.iam.gserviceaccount.com',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    private_key_id: 'k1',
    token_uri: 'https://oauth2.googleapis.com/token',
  };
  const [header, claims, signature] = assertion(key, 1_000).split('.');
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), {
    alg: 'RS256',
    typ: 'JWT',
    kid: 'k1',
  });
  assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url')), {
    iss: key.client_email,
    scope: SCOPE,
    aud: key.token_uri,
    iat: 1_000,
    exp: 4_600,
  });
  const verify = createVerify('RSA-SHA256');
  verify.update(`${header}.${claims}`);
  assert.ok(verify.verify(publicKey, signature, 'base64url'));
});

test("the extension's package.json holds an x.y.z version", () => {
  assert.match(JSON.parse(readFileSync(PACKAGE_JSON, 'utf8')).version, /^\d+\.\d+\.\d+$/);
});
