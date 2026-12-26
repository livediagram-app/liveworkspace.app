import { cutText } from '@liveworkspace/model-core/text-cut';
import { readAttempt } from './attempt';

// Send to Slide Deck and Send to Infographic (liveworkspace/docs/specs/004-index/send-to.md): a canvas selection
// drafted by AI as a new livedocuments document of the person's own. The index makes the empty document through
// livedocuments' template door (`POST /document-sends/documents`); the selection's outline travels to the new tab in
// its address fragment, which livedocuments' Describe a Document reads once and runs on. Shared by the editors (the
// ask, the fragment's writer), the index (the ask's reader) and livedocuments (the fragment's reader).
/** The outline's longest, in characters: what the fragment carries and Describe a Document's box takes. */
export const DOCUMENT_SEND_WORDS_MAX = 8_000;
/** The new document's name, at most. */
export const DOCUMENT_SEND_NAME_MAX = 120;

export const DOCUMENT_SEND_KINDS = ['slides', 'infographic'] as const;
export type DocumentSendKind = (typeof DOCUMENT_SEND_KINDS)[number];

export const isDocumentSendKind = (v: unknown): v is DocumentSendKind =>
  typeof v === 'string' && (DOCUMENT_SEND_KINDS as readonly string[]).includes(v);

/** The livedocuments template each kind starts from: one blank page of its kind. */
export const DOCUMENT_SEND_TEMPLATES: Readonly<Record<DocumentSendKind, string>> = {
  slides: 'blank-slide-deck',
  infographic: 'blank-infographic',
};

/** The kind's word in a name and on a button: "Deck", "Infographic". */
export const DOCUMENT_SEND_NOUNS: Readonly<Record<DocumentSendKind, string>> = {
  slides: 'Deck',
  infographic: 'Infographic',
};

/** The new document's name by default: "<source title> Deck", the title cut so the whole fits. */
export function documentSendName(sourceTitle: string, kind: DocumentSendKind): string {
  const tail = ` ${DOCUMENT_SEND_NOUNS[kind]}`;
  const head = cutText(sourceTitle.trim(), DOCUMENT_SEND_NAME_MAX - tail.length).trimEnd();
  return head ? `${head}${tail}` : DOCUMENT_SEND_NOUNS[kind];
}

// `POST /document-sends/documents`, with the person's own token.
export type DocumentSendAsk = {
  kind: DocumentSendKind;
  name: string;
  sourceId: string;
  // This attempt's id (attempt.ts).
  attempt?: string;
};

// An item id as the index takes them.
const ITEM_ID_MAX = 200;
const isItemId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= ITEM_ID_MAX;

export function readDocumentSendAsk(value: unknown): DocumentSendAsk | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const name = typeof v.name === 'string' ? v.name.trim() : '';
  if (!isDocumentSendKind(v.kind) || !isItemId(v.sourceId)) return null;
  if (!name || name.length > DOCUMENT_SEND_NAME_MAX) return null;
  const attempt = readAttempt(v.attempt);
  if (attempt === null) return null;
  return { kind: v.kind, name, sourceId: v.sourceId, ...(attempt ? { attempt } : {}) };
}

// The fragment's key, and the version of what it holds.
export const DOCUMENT_SEND_FRAGMENT = 'send';
const FRAGMENT_VERSION = 1;

/** What the new tab is told: the kind and the words Describe a Document runs on. */
export type DocumentSendFragment = { kind: DocumentSendKind; prompt: string };

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (text: string): Uint8Array | null => {
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
};

/** The fragment for the new tab's address, `send=<base64url JSON>`: the words cut to DOCUMENT_SEND_WORDS_MAX. */
export function documentSendFragment(send: DocumentSendFragment): string {
  const json = JSON.stringify({
    v: FRAGMENT_VERSION,
    kind: send.kind,
    prompt: cutText(send.prompt, DOCUMENT_SEND_WORDS_MAX),
  });
  return `${DOCUMENT_SEND_FRAGMENT}=${toBase64Url(new TextEncoder().encode(json))}`;
}

/** The send in an address's fragment (`#send=…`, with or without the `#`), or null when there is none that reads. */
export function readDocumentSendFragment(hash: string): DocumentSendFragment | null {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const raw = params.get(DOCUMENT_SEND_FRAGMENT);
  if (!raw) return null;
  const bytes = fromBase64Url(raw);
  if (!bytes) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const p = parsed as Record<string, unknown>;
  if (p.v !== FRAGMENT_VERSION || !isDocumentSendKind(p.kind)) return null;
  const prompt = typeof p.prompt === 'string' ? p.prompt.trim() : '';
  if (!prompt || prompt.length > DOCUMENT_SEND_WORDS_MAX) return null;
  return { kind: p.kind, prompt };
}

/** The address without the send's fragment, every other part kept. */
export function withoutDocumentSend(href: string): string {
  const url = new URL(href);
  const params = new URLSearchParams(url.hash.slice(1));
  if (!params.has(DOCUMENT_SEND_FRAGMENT)) return href;
  params.delete(DOCUMENT_SEND_FRAGMENT);
  const rest = params.toString();
  url.hash = rest ? `#${rest}` : '';
  return url.toString();
}
