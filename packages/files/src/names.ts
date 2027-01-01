// What a file is called (liveworkspace/docs/specs/006-media/files.md "Names"). A name comes from somebody's computer, so
// nothing in it is trusted: it is cleaned once here, for the row, the screen and a download's header alike.

import { cutText } from '@liveworkspace/model-core/text-cut';

/** The longest a file's whole name may be, its extension included: an item's title's cap. */
export const FILE_NAME_MAX = 200;
/** The longest an extension may be; anything longer after the last dot is part of the name. */
const EXT_MAX = 12;

export const UNNAMED_FILE = 'File';

// What can't be in a name: controls, the marks that turn text around (a name that reads "gpj.exe" backwards), zero-width
// marks, and what a folder or a drive is written with.
const isBanned = (code: number): boolean =>
  code < 0x20 ||
  (code >= 0x7f && code <= 0x9f) ||
  (code >= 0x200b && code <= 0x200f) ||
  (code >= 0x2028 && code <= 0x202e) ||
  (code >= 0x2060 && code <= 0x2069) ||
  code === 0xfeff ||
  // Half a character, which nothing can write down.
  (code >= 0xd800 && code <= 0xdfff) ||
  code === 0x2f ||
  code === 0x5c;

/** A name's extension with no dot, as it is written ("PDF"); '' for none. A leading dot is the name's, not an extension. */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return '';
  const ext = name.slice(dot + 1);
  return ext.length <= EXT_MAX && !ext.includes(' ') ? ext : '';
}

/** A name without its extension. */
export function stemOf(name: string): string {
  const ext = extensionOf(name);
  return ext ? name.slice(0, -(ext.length + 1)) : name;
}

// `stem` and its extension, held to FILE_NAME_MAX by the stem alone: a cut name keeps what it is.
function joined(stem: string, ext: string, after = ''): string {
  const tail = `${after}${ext ? `.${ext}` : ''}`;
  return `${cutText(stem, FILE_NAME_MAX - tail.length).trimEnd()}${tail}`;
}

/** The name a file is kept under, from what the browser sent. Never empty. */
export function cleanFileName(value: unknown): string {
  // Far past any real name, so a huge one costs nothing.
  const raw = typeof value === 'string' ? value.slice(0, 4_096) : '';
  let out = '';
  for (const char of raw) out += isBanned(char.codePointAt(0)!) ? ' ' : char;
  const name = out.split(' ').filter(Boolean).join(' ');
  if (name === '' || name === '.' || name === '..') return UNNAMED_FILE;
  return joined(stemOf(name), extensionOf(name));
}

/** The name a taken one is kept under instead: `Report.pdf` is `Report (1).pdf`, then `Report (2).pdf`. */
export function numberedName(name: string, n: number): string {
  return n <= 0 ? name : joined(stemOf(name), extensionOf(name), ` (${n})`);
}

/** A rename: the file keeps the extension it has, whatever was typed. */
export function renamedFile(typed: string, was: string): string {
  const ext = extensionOf(was);
  const name = cleanFileName(typed);
  if (!ext) return name;
  if (extensionOf(name).toLowerCase() === ext.toLowerCase()) return joined(stemOf(name), ext);
  return joined(name, ext);
}

/** A `Content-Disposition` naming the file: an ASCII name every client reads, then the real one (RFC 6266). Nothing of
 *  the name can end the header or start another. */
export function contentDisposition(kind: 'inline' | 'attachment', name: string): string {
  const clean = cleanFileName(name);
  let ascii = '';
  for (const char of clean) {
    const code = char.codePointAt(0)!;
    ascii +=
      code < 0x20 || code > 0x7e || char === '"' || char === '%' || char === ';' ? '_' : char;
  }
  const encoded = encodeURIComponent(clean).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
