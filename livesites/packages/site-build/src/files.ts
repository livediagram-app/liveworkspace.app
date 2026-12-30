// A build's files (blueprint site-build.md "The output"): each with its type, how long it may be cached, and its hash.
import { shortHash } from './hash';
import type { BuildFile, CacheClass } from './types';

export const TYPES = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  js: 'text/javascript; charset=utf-8',
} as const;

export async function file(
  path: string,
  contentType: string,
  body: string,
  cache: CacheClass,
): Promise<BuildFile> {
  return { path, contentType, body, cache, hash: await shortHash(body) };
}
