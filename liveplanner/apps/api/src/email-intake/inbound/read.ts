// A message as an app takes it in (liveworkspace/docs/specs/003-accounts/inbound-email.md "The reader"): who sent it
// and whether they proved it, its subject, its text and its attachments. Never throws: what cannot be read is empty.
import { authenticationOf, type InboundAuthentication } from './authentication';
import { htmlToText } from './html-text';
import {
  byteString,
  bytesOf,
  decodeBody,
  decodeCharset,
  headerParams,
  leavesOf,
  parseMime,
  type MimePart,
} from './mime';
import { addressOf, decodeEncodedWords } from './words';

export type InboundAttachment = { name: string; type: string; bytes: Uint8Array };

export type InboundMail = {
  // The header From address, lower-cased; null when the message names none.
  from: string | null;
  subject: string;
  text: string;
  attachments: InboundAttachment[];
  authentication: InboundAuthentication;
};

export type ReadOptions = {
  // The authserv-ids whose Authentication-Results count (Email Routing's).
  trustedAuthServIds: readonly string[];
  // The SMTP envelope sender (`message.from`).
  envelopeFrom: string;
};

const collapse = (s: string) => s.split(/\s/).filter(Boolean).join(' ');

function dispositionOf(part: MimePart): { attachment: boolean; name: string | undefined } {
  const { main, params } = headerParams(part.headers.get('content-disposition') ?? '');
  const name = params['filename'] ?? part.params['name'];
  return {
    attachment:
      main === 'attachment' ||
      name !== undefined ||
      part.type === 'message/rfc822' ||
      part.type.startsWith('image/'),
    name: name === undefined ? undefined : decodeEncodedWords(name),
  };
}

function bodyText(part: MimePart): string {
  const bytes = decodeBody(part.raw, part.headers.get('content-transfer-encoding'));
  return decodeCharset(bytes, part.params['charset']);
}

// Plain text as written, its indents kept: line ends made LF, trailing spaces and blank lines at the ends dropped.
function plainText(text: string): string {
  return text
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

type Texts = { plain: string[]; html: string[] };

const isAttachment = (part: MimePart) => dispositionOf(part).attachment;

// The message's text parts, in order. One typed around a picture comes in pieces, each its own part, and every piece
// is kept; an alternative says one thing several ways, so the first way of each kind is.
function textsOf(part: MimePart): Texts {
  if (part.children.length === 0) {
    if (part.type.startsWith('multipart/') || isAttachment(part)) return { plain: [], html: [] };
    return {
      plain: part.type === 'text/plain' ? [bodyText(part)] : [],
      html: part.type === 'text/html' ? [bodyText(part)] : [],
    };
  }
  const each = part.children.map(textsOf);
  if (part.type === 'multipart/alternative')
    return {
      plain: each.find((t) => t.plain.length > 0)?.plain ?? [],
      html: each.find((t) => t.html.length > 0)?.html ?? [],
    };
  return { plain: each.flatMap((t) => t.plain), html: each.flatMap((t) => t.html) };
}

const joined = (pieces: readonly string[], read: (piece: string) => string): string =>
  pieces
    .map(read)
    .filter((piece) => piece !== '')
    .join('\n');

/** The message's bytes, read. */
export function readInboundMail(raw: Uint8Array, opts: ReadOptions): InboundMail {
  const root = parseMime(byteString(raw));
  const from = addressOf(decodeEncodedWords(root.headers.get('from') ?? ''));
  const subject = collapse(decodeEncodedWords(root.headers.get('subject') ?? ''));
  const attachments: InboundAttachment[] = [];
  for (const part of leavesOf(root)) {
    const disposition = dispositionOf(part);
    if (!disposition.attachment) continue;
    attachments.push({
      name: disposition.name?.trim() || 'attachment',
      type: part.type,
      bytes: bytesOf(decodeBody(part.raw, part.headers.get('content-transfer-encoding'))),
    });
  }
  const texts = textsOf(root);
  // A plain part some senders leave empty says nothing: the HTML does.
  const text = joined(texts.plain, plainText) || joined(texts.html, htmlToText);
  const authentication = authenticationOf(root.headers.get('authentication-results'), {
    trusted: opts.trustedAuthServIds,
    from,
    envelopeFrom: opts.envelopeFrom,
  });
  return { from, subject, text, attachments, authentication };
}
