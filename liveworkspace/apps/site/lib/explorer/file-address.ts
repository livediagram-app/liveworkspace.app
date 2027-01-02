// A file's own address on this site (liveworkspace/docs/specs/004-index/one-explorer.md "A file's own address"):
// `/file/<id>` over the Explorer, `/file/share/<code>` for a link's visitor. One static page serves each
// (worker/index.ts), so the id and the code are read here.

import { FILE_PAGE_PATH } from '@liveworkspace/files';

const SHARE = 'share';

function partsOf(pathname: string): string[] {
  const parts = pathname.split('/').filter(Boolean);
  return `/${parts[0] ?? ''}` === FILE_PAGE_PATH ? parts.slice(1).map(decoded) : [];
}

const decoded = (part: string): string => {
  try {
    return decodeURIComponent(part);
  } catch {
    return '';
  }
};

/** The file an address names, or null for any other address. */
export function fileIdOf(pathname: string): string | null {
  const [id, ...more] = partsOf(pathname);
  return id && id !== SHARE && more.length === 0 ? id : null;
}

/** The share link an address names, or null. */
export function fileShareCodeOf(pathname: string): string | null {
  const [share, code, ...more] = partsOf(pathname);
  return share === SHARE && code && more.length === 0 ? code : null;
}

/** The static page that answers a file's address, or null for any other address (the Worker's and the dev server's). */
export function filePageFor(pathname: string): string | null {
  if (fileShareCodeOf(pathname)) return '/file/share';
  return fileIdOf(pathname) ? '/explorer/file' : null;
}
