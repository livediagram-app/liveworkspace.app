// In-memory stand-ins for publishing's bindings, for its tests: the registry's core over node's SQLite, a KV and an
// R2 bucket in maps. Not a `.test.ts` file, so vitest doesn't collect it as a suite.

import { DatabaseSync } from 'node:sqlite';
import { RegistryCore, type RegistrySql } from './registry-core';
import type { RegistryApi } from './publish-service';

export function nodeRegistrySql(): RegistrySql {
  const db = new DatabaseSync(':memory:');
  return {
    rows: <T>(query: string, ...bindings: unknown[]) =>
      db.prepare(query).all(...(bindings as never[])) as T[],
    run: (query, ...bindings) => {
      db.prepare(query).run(...(bindings as never[]));
    },
    script: (ddl) => db.exec(ddl),
  };
}

export function memoryKv() {
  const values = new Map<string, string>();
  const kv = {
    put: async (key: string, value: string) => {
      values.set(key, value);
    },
    delete: async (key: string) => {
      values.delete(key);
    },
    get: async (key: string) => values.get(key) ?? null,
  };
  const read = (key: string): unknown => (values.has(key) ? JSON.parse(values.get(key)!) : null);
  return { kv, values, read };
}

export function memoryBucket() {
  const objects = new Map<
    string,
    { body: Uint8Array; httpMetadata?: R2HTTPMetadata; customMetadata?: Record<string, string> }
  >();
  const toBytes = async (v: unknown): Promise<Uint8Array> => {
    if (typeof v === 'string') return new TextEncoder().encode(v);
    if (v instanceof Uint8Array) return v;
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    return new Uint8Array(await new Response(v as BodyInit).arrayBuffer());
  };
  const bucket = {
    put: async (key: string, value: unknown, opts: R2PutOptions = {}) => {
      objects.set(key, {
        body: await toBytes(value),
        httpMetadata: opts.httpMetadata as R2HTTPMetadata,
        customMetadata: opts.customMetadata,
      });
      return {};
    },
    head: async (key: string) => (objects.has(key) ? { key } : null),
    get: async (key: string) => {
      const o = objects.get(key);
      return o ? { ...o, text: async () => new TextDecoder().decode(o.body) } : null;
    },
    delete: async (keys: string | string[]) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) objects.delete(k);
    },
    list: async ({ prefix = '' }: { prefix?: string } = {}) => ({
      objects: [...objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })),
      truncated: false,
    }),
  };
  return { bucket: bucket as unknown as R2Bucket, objects };
}

/** A registry core behind the async face the Durable Object's stub has. */
export function registryApiOf(core: RegistryCore): RegistryApi {
  return {
    site: async (id) => core.site(id),
    siteOfHost: async (h) => core.siteOfHost(h),
    checkName: async (n, id) => core.checkName(n, id),
    goLive: (i) => core.goLive(i),
    unpublish: (id) => core.unpublish(id),
    changeName: (id, n) => core.changeName(id, n),
    setDomain: (id, d) => core.setDomain(id, d),
    updateDomain: (id, u) => core.updateDomain(id, u),
    removeDomain: (id) => core.removeDomain(id),
    setBadge: async (id, s) => core.setBadge(id, s),
    trash: (id) => core.trash(id),
    untrash: (id) => core.untrash(id),
    unverifiedDomains: async (before, limit) => core.unverifiedDomains(before, limit),
    releaseDomain: (id, h) => core.releaseDomain(id, h),
    forget: (id) => core.forget(id),
    forgotFiles: async (id) => core.forgotFiles(id),
    leftHostnames: async (n, id) => core.leftHostnames(n, id),
    isLeftHostname: async (cf) => core.isLeftHostname(cf),
    settleHostname: async (cf, gone) => core.settleHostname(cf, gone),
    filesDue: async (n) => core.filesDue(n),
    claimFiles: (id) => core.claimFiles(id),
    filesComing: async (id) => core.filesComing(id),
    filesDeleted: async (id) => core.filesDeleted(id),
    filesLater: async (id) => core.filesLater(id),
    dropOldReports: async () => core.dropOldReports(),
    owedMail: async (n, id) => core.owedMail(n, id),
    claimMail: async (id) => core.claimMail(id),
    settleMail: async (id, done) => core.settleMail(id, done),
  };
}

/** A registry of its own, over node's SQLite and an in-memory KV. */
export function testRegistry(now: () => number = Date.now, sitesDomain = 'livesites.app') {
  const kv = memoryKv();
  const core = new RegistryCore(nodeRegistrySql(), kv.kv, sitesDomain, now);
  const api = registryApiOf(core);
  return { core, api, kv };
}

/** The header of a PNG of this size: enough for the build to sniff and size it. */
export function pngHeader(width: number, height: number): Uint8Array {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(b.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return b;
}

/** A Google Fonts stylesheet answer and its two files, behind a `fetch`. */
export function fontsFetch(): { fetch: typeof fetch; calls: string[] } {
  const calls: string[] = [];
  const css = `/* cyrillic */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: swap; src: url(https://fonts.gstatic.com/s/inter/cyr.woff2) format('woff2'); unicode-range: U+0400-045F; }
/* latin-ext */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: swap; src: url(https://fonts.gstatic.com/s/inter/ext.woff2) format('woff2'); unicode-range: U+0100-02BA; }
/* latin */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: swap; src: url(https://fonts.gstatic.com/s/inter/latin.woff2) format('woff2'); unicode-range: U+0000-00FF; }
/* latin */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 700; font-display: swap; src: url(https://fonts.gstatic.com/s/inter/latin.woff2) format('woff2'); unicode-range: U+0000-00FF; }
/* latin */
@font-face { font-family: 'Fraunces'; font-style: normal; font-weight: 400; font-display: swap; src: url(https://fonts.gstatic.com/s/fraunces/latin.woff2) format('woff2'); unicode-range: U+0000-00FF; }
`;
  const fetchFn = (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (url.startsWith('https://fonts.googleapis.com/'))
      return new Response(css, { headers: { 'Content-Type': 'text/css' } });
    if (url.startsWith('https://fonts.gstatic.com/')) return new Response(`woff2:${url}`);
    return new Response('nope', { status: 404 });
  }) as typeof fetch;
  return { fetch: fetchFn, calls };
}
