// Content hashes (docs/specs/040-publishing/blueprints/site-build.md "The output"): SHA-256 through Web Crypto, so the
// build runs the same in a Worker and in Vitest.

const encoder = new TextEncoder();

/** The SHA-256 of `data` as lower-case hex. */
export async function sha256Hex(data: string | Uint8Array | ArrayBuffer): Promise<string> {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A file's short hash: the first 10 hex characters of its SHA-256. */
export async function shortHash(body: string): Promise<string> {
  return (await sha256Hex(body)).slice(0, 10);
}

/** UTF-8 bytes of a string: what a file weighs on the wire before compression. */
export function byteLength(text: string): number {
  return encoder.encode(text).byteLength;
}

/** A stable, synchronous 32-bit hash (FNV-1a) as 8 hex characters, for class names and fingerprints. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
