// A file's address for a browser (liveworkspace/docs/specs/006-media/files.md "Reading"). An <img>, a <video> and a
// download can't send a token, so the address says who it was made for, signed with the key this service and the index
// share and nothing else. It opens nothing by itself: every read asks the index whether that person, or that link, still
// may (index-door.ts askRead).

import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { FILE_TICKET_MS } from '@liveworkspace/files';
import type { Env } from '../env';
import type { FilePass } from './index-door';

type Ticket = FilePass & { file: string; until: number };

const TICKET_MAX = 2_000;
const encoder = new TextEncoder();

const toText = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

function toBytes(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    );
  } catch {
    return null;
  }
}

// A key of its own, made from the shared one, so what is signed here can never be taken for anything else signed with it.
const keyOf = (secret: string): Promise<CryptoKey> =>
  crypto.subtle.importKey(
    'raw',
    encoder.encode(`liveworkspace file address\n${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );

/** A signed address's ticket, or null when this deploy has no key to sign with. */
export async function signTicket(
  env: Env,
  file: string,
  pass: FilePass,
  now = Date.now(),
): Promise<{ ticket: string; expiresAt: number } | null> {
  const secret = env.INDEX_KEY_MEDIA?.trim();
  if (!secret) return null;
  const until = now + FILE_TICKET_MS;
  const body = encoder.encode(JSON.stringify({ ...pass, file, until } satisfies Ticket));
  const mark = await crypto.subtle.sign('HMAC', await keyOf(secret), body);
  return { ticket: `${toText(body)}.${toText(new Uint8Array(mark))}`, expiresAt: until };
}

/** Who a ticket for `file` reads as, or null for one that isn't ours, isn't this file's or has run out. */
export async function readTicket(
  env: Env,
  file: string,
  ticket: string,
  now = Date.now(),
): Promise<FilePass | null> {
  if (ticket.length > TICKET_MAX) return null;
  const [text, sign, more] = ticket.split('.');
  const body = text ? toBytes(text) : null;
  const mark = sign ? toBytes(sign) : null;
  if (!body || !mark || more !== undefined) return null;
  // Both, while a rotation of the key runs.
  const keys = serviceKeys(env, 'INDEX_KEY_MEDIA');
  const checks = await Promise.all(
    keys.map(async (key) => crypto.subtle.verify('HMAC', await keyOf(key), mark, body)),
  );
  if (!checks.includes(true)) return null;
  const read = JSON.parse(new TextDecoder().decode(body)) as Ticket;
  if (read.file !== file || read.until <= now) return null;
  return { person: read.person, code: read.code, mark: read.mark };
}
