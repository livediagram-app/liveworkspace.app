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

/** A KV namespace over `values`: `get` (as JSON when a string is stored), and `put` and `delete` on the same object,
 *  each put's options kept in `puts`. */
export function memoryKv(
  values: Record<string, unknown>,
  puts: { key: string; options?: KVNamespacePutOptions }[] = [],
): KVNamespace {
  return {
    get: async (key: string, opts?: { type?: string } | string) => {
      const v = values[key] ?? null;
      const type = typeof opts === 'string' ? opts : opts?.type;
      return type === 'json' && typeof v === 'string' ? (JSON.parse(v) as unknown) : v;
    },
    put: async (key: string, value: string, options?: KVNamespacePutOptions) => {
      values[key] = value;
      puts.push({ key, options });
    },
    delete: async (key: string) => {
      delete values[key];
    },
  } as unknown as KVNamespace;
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
    APP_HOST: 'www.livesites.app',
    ...extra,
  };
}

type ElementHandler = { element?(el: unknown): void; text?(chunk: unknown): void };

/** HTMLRewriter is a Workers runtime global: this stand-in runs element handlers on every start tag (`*` or a tag name
 *  selector) and text handlers on a `<style>` element's text, one chunk, enough for the host's own HTML. Stub it with
 *  `vi.stubGlobal('HTMLRewriter', TestHTMLRewriter)`. */
export class TestHTMLRewriter {
  private handlers: [string, ElementHandler][] = [];
  on(selector: string, handler: ElementHandler) {
    this.handlers.push([selector, handler]);
    return this;
  }
  transform(response: Response): Response {
    const run = async () => {
      let html = await response.text();
      html = html.replace(
        /<([a-zA-Z][\w:-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*(\/?)>/g,
        (_all, tag: string, raw: string, close: string) => {
          const attrs: [string, string][] = [];
          for (const m of raw.matchAll(/([^\s=>]+)(?:="([^"]*)")?/g))
            attrs.push([m[1]!, m[2] ?? '']);
          const el = {
            tagName: tag.toLowerCase(),
            getAttribute: (n: string) => attrs.find(([k]) => k === n)?.[1] ?? null,
            setAttribute: (n: string, v: string) => {
              const at = attrs.find(([k]) => k === n);
              if (at) at[1] = v;
              else attrs.push([n, v]);
            },
          };
          for (const [sel, h] of this.handlers)
            if (h.element && (sel === '*' || sel === el.tagName)) h.element(el);
          return `<${tag}${attrs.map(([k, v]) => ` ${k}="${v}"`).join('')}${close ? ' /' : ''}>`;
        },
      );
      html = html.replace(
        /(<style[^>]*>)([\s\S]*?)(<\/style>)/g,
        (_all, open: string, text: string, end: string) => {
          let out = text;
          for (const [sel, h] of this.handlers)
            if (h.text && sel === 'style')
              h.text({
                text,
                lastInTextNode: true,
                replace: (content: string) => void (out = content),
                remove: () => void (out = ''),
              });
          return `${open}${out}${end}`;
        },
      );
      return html;
    };
    const headers = new Headers(response.headers);
    return new Response(
      new ReadableStream({
        async start(c) {
          c.enqueue(new TextEncoder().encode(await run()));
          c.close();
        },
      }),
      { status: response.status, headers },
    );
  }
}
