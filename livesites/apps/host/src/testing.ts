// In-memory stand-ins for the host's bindings, for its tests.
import type { Env } from './env';

export type Stored = {
  body: string | Uint8Array;
  contentType?: string;
  meta?: Record<string, string>;
};

export function memoryBucket(files: Record<string, Stored>): R2Bucket {
  const objectOf = (key: string) => {
    const f = files[key];
    if (!f) return null;
    const bytes = typeof f.body === 'string' ? new TextEncoder().encode(f.body) : f.body;
    return {
      key,
      size: bytes.byteLength,
      etag: `etag-${key.length}`,
      httpMetadata: { contentType: f.contentType },
      customMetadata: f.meta ?? {},
      get body() {
        return new Response(bytes).body!;
      },
    };
  };
  return {
    get: async (key: string) => objectOf(key),
    head: async (key: string) => objectOf(key),
  } as unknown as R2Bucket;
}

export function memoryKv(values: Record<string, unknown>): KVNamespace {
  return { get: async (key: string) => values[key] ?? null } as unknown as KVNamespace;
}

export const ctx = { waitUntil: () => {} };

export function testEnv(
  kv: Record<string, unknown>,
  files: Record<string, Stored>,
  extra: Partial<Env> = {},
): Env {
  return {
    SITES_BUCKET: memoryBucket(files),
    SITES_KV: memoryKv(kv),
    SITES_DOMAIN: 'livesites.app',
    ...extra,
  };
}
