// Header words (liveworkspace/docs/specs/003-accounts/inbound-email.md "The reader"): RFC 2047 encoded words in a
// subject or a file name, and the bare address of a From value. Index scans, left to right.
import { bytesOf, decodeCharset, hexByte } from './mime';

// One `=?charset?B|Q?text?=` word at `at`, its bytes still in its charset, or null when the text there is not one.
function wordAt(s: string, at: number): { bytes: string; charset: string; end: number } | null {
  const q1 = s.indexOf('?', at + 2);
  if (q1 < 0) return null;
  const mode = s[q1 + 1]?.toUpperCase();
  if ((mode !== 'B' && mode !== 'Q') || s[q1 + 2] !== '?') return null;
  const close = s.indexOf('?=', q1 + 3);
  if (close < 0) return null;
  // RFC 2231 lets a language follow the charset (`utf-8*en`): only the charset is read.
  const charset = s
    .slice(at + 2, q1)
    .split('*')[0]!
    .toLowerCase();
  const body = s.slice(q1 + 3, close);
  let bytes = '';
  if (mode === 'B') {
    const clean = body.replace(/[^A-Za-z0-9+/]/g, '');
    try {
      bytes = atob(clean.padEnd(Math.ceil(clean.length / 4) * 4, '='));
    } catch {
      return null;
    }
  } else {
    for (let i = 0; i < body.length; i++) {
      const c = body[i]!;
      const byte = c === '=' ? hexByte(body, i + 1) : -1;
      if (byte >= 0) {
        bytes += String.fromCharCode(byte);
        i += 2;
      } else bytes += c === '_' ? ' ' : c;
    }
  }
  return { bytes, charset, end: close + 2 };
}

const utf8 = new TextDecoder('utf-8', { fatal: true });

// Header text outside an encoded word: UTF-8 when its bytes are (many senders write it raw), else Latin-1 as it is.
function rawHeaderText(text: string): string {
  let high = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c > 0xff) return text;
    if (c > 0x7f) high = true;
  }
  if (!high) return text;
  try {
    return utf8.decode(bytesOf(text));
  } catch {
    return text;
  }
}

/** A header value with its encoded words decoded; the space between two encoded words is dropped, as the RFC says.
 *  Two such words in one charset are read as one run of bytes: a sender may cut a word inside a character. The value
 *  is otherwise read as UTF-8 where it is that, else as Latin-1, as headers arrive. */
export function decodeEncodedWords(value: string): string {
  let out = '';
  let at = 0;
  let lastWordEnd = -1;
  // The encoded words read so far whose bytes are not decoded yet.
  let run = { charset: '', bytes: '' };
  const flush = () => {
    if (run.bytes) out += decodeCharset(run.bytes, run.charset);
    run = { charset: '', bytes: '' };
  };
  while (at < value.length) {
    const start = value.indexOf('=?', at);
    if (start < 0) break;
    const word = wordAt(value, start);
    if (!word) {
      flush();
      out += rawHeaderText(value.slice(at, start + 2));
      at = start + 2;
      continue;
    }
    const between = value.slice(at, start);
    if (!(lastWordEnd === at && between.trim() === '')) {
      flush();
      out += rawHeaderText(between);
    }
    if (run.charset !== word.charset) flush();
    run = { charset: word.charset, bytes: run.bytes + word.bytes };
    at = word.end;
    lastWordEnd = at;
  }
  flush();
  return out + rawHeaderText(value.slice(at));
}

/** The bare address of a From value (`Name <a@b.c>` or `a@b.c`), lower-cased, or null when there is none. */
export function addressOf(value: string | undefined): string | null {
  if (!value) return null;
  const open = value.lastIndexOf('<');
  const close = open < 0 ? -1 : value.indexOf('>', open);
  let address = open >= 0 && close > open ? value.slice(open + 1, close) : value;
  address = address.trim().toLowerCase();
  const at = address.indexOf('@');
  if (at < 1 || at !== address.lastIndexOf('@') || at === address.length - 1) return null;
  for (let i = 0; i < address.length; i++) {
    const c = address.charCodeAt(i);
    if (c <= 32 || c === 127 || address[i] === '<' || address[i] === '>' || address[i] === ',')
      return null;
  }
  return address;
}
