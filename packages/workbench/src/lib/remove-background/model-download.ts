// Fetching the model (liveworkspace/docs/specs/011-workbench/remove-background.md "The model"): Cache Storage first, so only the
// first Remove Background that needs it downloads it; then each missing part streamed with its bytes counted, checked
// against its SHA-256 and kept. A part whose bytes do not match is dropped from the cache and fetched once more.
import type { ModelPart } from './model-files';

/** The Cache Storage cache the parts are kept in. A new model gets new hashed URLs, so the name never changes. */
export const MODEL_CACHE = 'remove-background';

export class ModelDownloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ModelDownloadError';
  }
}

type CacheLike = {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
  delete(url: string): Promise<boolean>;
};

export type DownloadDeps = {
  /** Bytes in hand so far (cached parts count at once) and the whole. */
  onBytes: (received: number, total: number) => void;
  signal?: AbortSignal;
  fetch?: (url: string, init: { signal?: AbortSignal }) => Promise<Response>;
  /** The opened cache; null where Cache Storage is missing (an insecure origin), and every part is fetched. */
  openCache?: () => Promise<CacheLike | null>;
  sha256?: (bytes: Uint8Array) => Promise<string>;
};

const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

const webSha256 = async (bytes: Uint8Array) =>
  hex(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));

const webCache = async (): Promise<CacheLike | null> => {
  try {
    return typeof caches === 'undefined' ? null : await caches.open(MODEL_CACHE);
  } catch {
    return null;
  }
};

/** The model's bytes, every part in order, joined. Throws ModelDownloadError, or the signal's AbortError. */
export async function downloadModel(
  parts: readonly ModelPart[],
  deps: DownloadDeps,
): Promise<Uint8Array> {
  const fetchPart = deps.fetch ?? ((url, init) => fetch(url, init));
  const sha256 = deps.sha256 ?? webSha256;
  const cache = await (deps.openCache ?? webCache)();
  const total = parts.reduce((sum, p) => sum + p.bytes, 0);
  const done: number[] = parts.map(() => 0);
  const report = () =>
    deps.onBytes(
      done.reduce((a, b) => a + b, 0),
      total,
    );
  const out = new Uint8Array(total);
  let offset = 0;
  for (const [i, part] of parts.entries()) {
    deps.signal?.throwIfAborted();
    let bytes = await fromCache(cache, part, sha256);
    if (bytes) {
      done[i] = part.bytes;
      report();
    } else {
      bytes = await fetchChecked(part, fetchPart, sha256, deps.signal, (n) => {
        done[i] = n;
        report();
      });
      await cache?.put(part.url, new Response(bytes as Uint8Array<ArrayBuffer>)).catch(() => {});
    }
    out.set(bytes, offset);
    offset += bytes.length;
  }
  return out;
}

async function fromCache(
  cache: CacheLike | null,
  part: ModelPart,
  sha256: (bytes: Uint8Array) => Promise<string>,
): Promise<Uint8Array | null> {
  const hit = await cache?.match(part.url).catch(() => undefined);
  if (!hit) return null;
  const bytes = new Uint8Array(await hit.arrayBuffer());
  if (bytes.length === part.bytes && (await sha256(bytes)) === part.sha256) return bytes;
  await cache?.delete(part.url).catch(() => false);
  return null;
}

async function fetchChecked(
  part: ModelPart,
  fetchPart: NonNullable<DownloadDeps['fetch']>,
  sha256: (bytes: Uint8Array) => Promise<string>,
  signal: AbortSignal | undefined,
  onProgress: (received: number) => void,
): Promise<Uint8Array> {
  // One retry: a part cut short or garbled by the network once is fetched again; twice is a failure.
  for (let attempt = 0; attempt < 2; attempt++) {
    const bytes = await fetchStreamed(part, fetchPart, signal, onProgress);
    if (bytes.length === part.bytes && (await sha256(bytes)) === part.sha256) return bytes;
    onProgress(0);
  }
  throw new ModelDownloadError(`model part did not match its hash: ${part.url}`);
}

async function fetchStreamed(
  part: ModelPart,
  fetchPart: NonNullable<DownloadDeps['fetch']>,
  signal: AbortSignal | undefined,
  onProgress: (received: number) => void,
): Promise<Uint8Array> {
  let res: Response;
  try {
    res = await fetchPart(part.url, { signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ModelDownloadError(`model part could not be fetched: ${part.url}`);
  }
  if (!res.ok || !res.body) throw new ModelDownloadError(`model part answered ${res.status}`);
  const bytes = new Uint8Array(part.bytes);
  let received = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    // More than promised: not the part; the hash check fails it.
    if (received + value.length > bytes.length) return new Uint8Array(0);
    bytes.set(value, received);
    received += value.length;
    onProgress(received);
  }
  return received === bytes.length ? bytes : bytes.subarray(0, received);
}
