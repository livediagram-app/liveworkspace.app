// Comment mentions (docs/specs/012-collaboration/comment-mentions.md): the structured list of teammates a
// comment `@`-tags, the handle a name becomes, and the pure helpers both the
// editor (composing, rendering) and the api worker (sanitising, indexing)
// share, so the two sides agree on what a mention is.

// One mentioned teammate. `userId` is their account id (null for an invited
// member the lazy claim hasn't identified); `memberId` their team membership
// row id. `handle` is what the text carries after the `@`.
export type CommentMention = {
  userId: string | null;
  memberId?: string;
  name: string;
  handle: string;
};

export const MENTIONS_MAX = 20;
const MENTION_FIELD_MAX = 100;

// `Thomas McClean` -> `thomas-mcclean`: lower kebab case, accents folded,
// anything else dropped. Empty when nothing usable is left.
export function mentionHandle(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MENTION_FIELD_MAX)
    .replace(/^-|-$/g, '');
}

// `base-n`, cut so it still fits MENTION_FIELD_MAX (a longer handle is dropped on save) and never ends the cut base
// on a dash (`a--2` would not read back as one handle).
const suffixed = (base: string, n: number) => {
  const suffix = `-${n}`;
  return `${base.slice(0, MENTION_FIELD_MAX - suffix.length).replace(/-+$/, '')}${suffix}`;
};

// Handles for a list of people, unique in list order: the second
// `thomas-mcclean` becomes `thomas-mcclean-2`. A person whose name yields
// nothing falls back to the local part of their email, then to `teammate`.
// A suffix never lands on a handle someone already has: a member called
// "Sam Lee 2" listed after two Sam Lees gets `sam-lee-2-2`, not a second
// `sam-lee-2` that one mention would tag both of.
export function assignHandles<T extends { name: string; email?: string | null }>(
  people: readonly T[],
): (T & { handle: string })[] {
  const taken = new Set<string>();
  // The last suffix tried per base, so a long run of one name stays linear.
  const next = new Map<string, number>();
  return people.map((p) => {
    const base =
      mentionHandle(p.name) || mentionHandle((p.email ?? '').split('@')[0] ?? '') || 'teammate';
    let handle = base;
    if (taken.has(handle)) {
      let n = (next.get(base) ?? 1) + 1;
      while (taken.has(suffixed(base, n))) n += 1;
      next.set(base, n);
      handle = suffixed(base, n);
    }
    taken.add(handle);
    return { ...p, handle };
  });
}

// Whether `@handle` appears in the text as a whole token (not as the prefix
// of a longer handle, and not glued to the end of a word like an email).
export function textMentions(text: string, handle: string): boolean {
  const escaped = handle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\w@])@${escaped}(?![\\w-])`, 'i').test(text);
}

// The mentions a comment keeps on send: those whose handle is still in the
// text, once each, capped.
export function mentionsInText(text: string, picked: readonly CommentMention[]): CommentMention[] {
  const seen = new Set<string>();
  const out: CommentMention[] = [];
  for (const m of picked) {
    const key = m.memberId ?? m.userId ?? m.handle;
    if (seen.has(key) || !textMentions(text, m.handle)) continue;
    seen.add(key);
    out.push(m);
    if (out.length === MENTIONS_MAX) break;
  }
  return out;
}

// Server-side cleaning of a list that arrived from a client: shape, caps and
// string fields only. Anything malformed is dropped, never repaired into
// something else. Returns undefined when nothing survives.
export function sanitizeMentions(value: unknown): CommentMention[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: CommentMention[] = [];
  const short = (v: unknown): v is string =>
    typeof v === 'string' && v.length > 0 && v.length <= MENTION_FIELD_MAX;
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const m = raw as Record<string, unknown>;
    const userId = m.userId === null ? null : short(m.userId) ? m.userId : undefined;
    const memberId = short(m.memberId) ? m.memberId : undefined;
    if (userId === undefined || (!userId && !memberId)) continue;
    if (!short(m.name) || !short(m.handle)) continue;
    out.push({ userId, ...(memberId ? { memberId } : {}), name: m.name, handle: m.handle });
    if (out.length === MENTIONS_MAX) break;
  }
  return out.length ? out : undefined;
}

/** A mention as someone who cannot edit reads it: the name and handle its chip is drawn from, and no id. */
export function mentionByName(m: CommentMention): CommentMention {
  return { userId: null, name: m.name, handle: m.handle };
}

/** A comment as someone who cannot edit reads it. The same object when it mentions nobody by id. */
export function withMentionsByName<C extends { mentions?: CommentMention[] }>(comment: C): C {
  return comment.mentions?.some((m) => m.userId || m.memberId)
    ? { ...comment, mentions: comment.mentions.map(mentionByName) }
    : comment;
}

// A payload that holds a comment's `mentions`, whatever it nests in. A quote inside a string is escaped in JSON, so
// words that say this are never it.
export const holdsMentions = (json: string): boolean => json.includes('"mentions":[');

/** Any JSON payload with every comment's mentions by name, wherever they sit in it: what a live frame carries to a
 *  session that cannot edit. The same text, unparsed, when it holds none. */
export function jsonWithMentionsByName(json: string): string {
  if (!holdsMentions(json)) return json;
  return JSON.stringify(JSON.parse(json), (key, value: unknown) =>
    key === 'mentions' && Array.isArray(value)
      ? value.map((m: unknown) =>
          m && typeof m === 'object' && 'handle' in m ? mentionByName(m as CommentMention) : m,
        )
      : value,
  );
}

/** The handles a sent list names without an id: a reader's copy of a comment's own mentions (`mentionByName`), which
 *  the server matches to the ids it holds. */
export function handlesWithoutIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MENTIONS_MAX).flatMap((raw: unknown) => {
    const m = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    return !m.userId && !m.memberId && typeof m.handle === 'string' ? [m.handle] : [];
  });
}

// Split a comment's text into plain runs and the `@handle` runs that match
// one of its mentions, for the chip rendering. Unmatched `@words` stay plain.
type MentionSegment = { text: string; mention?: CommentMention };

export function mentionSegments(
  text: string,
  mentions: readonly CommentMention[] | undefined,
): MentionSegment[] {
  if (!mentions?.length) return [{ text }];
  const byHandle = new Map(mentions.map((m) => [m.handle.toLowerCase(), m]));
  const out: MentionSegment[] = [];
  // The same whole-token rule as textMentions: `@sam_x` and `@sam-` are not `@sam`.
  const re = /(^|[^\w@])@([a-z0-9]+(?:-[a-z0-9]+)*)(?![\w-])/gi;
  let last = 0;
  for (let hit = re.exec(text); hit; hit = re.exec(text)) {
    const mention = byHandle.get(hit[2]!.toLowerCase());
    if (!mention) continue;
    const start = hit.index + hit[1]!.length;
    if (start > last) out.push({ text: text.slice(last, start) });
    out.push({ text: `@${hit[2]}`, mention });
    last = start + 1 + hit[2]!.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

// --- A closed account's mentions (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an account",
// Work Tracker 1947): the index scrubs them from a thread's latest text, and each app's anonymiseJson
// (@liveworkspace/index-app) from the comment text itself, so a later push can't bring one back.

export type MentionToken = { text: string; becomes: string };

/** What an `@` mention of these people looks like in text, `@<name>` and `@<handle>` (a handle given, else made from
 *  the name), each becoming `@<replacement>` or its handle. Longest first, so a longer one that starts the same is
 *  tried before a shorter. */
export function mentionTokens(
  people: readonly { name?: string | null; handle?: string | null }[],
  replacement: string,
): MentionToken[] {
  const asName = `@${replacement}`;
  const asHandle = `@${mentionHandle(replacement)}`;
  const tokens = new Map<string, string>();
  for (const { name, handle } of people) {
    const trimmed = name?.trim();
    if (trimmed) tokens.set(`@${trimmed}`, asName);
    const tag = handle?.trim() || (trimmed ? mentionHandle(trimmed) : '');
    if (tag) tokens.set(`@${tag}`, asHandle);
  }
  return [...tokens]
    .map(([text, becomes]) => ({ text, becomes }))
    .sort((a, b) => b.text.length - a.text.length);
}

// A character that carries a name or handle on: a match followed by one is part of a longer name, and is left.
const continuesName = (ch: string | undefined): boolean =>
  ch !== undefined && (ch === '-' || ch === '_' || /[\p{L}\p{N}]/u.test(ch));

/** The text with every whole mention replaced. One pass left to right, no regular expression over the text: at each
 *  `@` that starts a word (not one inside an address, `a@b`), the first token, longest first, that starts there and
 *  ends on a boundary. A plain name with no `@` is never touched. */
export function scrubMentions(text: string, tokens: readonly MentionToken[]): string {
  if (tokens.length === 0 || !text.includes('@')) return text;
  let out = '';
  let from = 0;
  let at = text.indexOf('@');
  while (at !== -1) {
    const hit =
      !continuesName(text[at - 1]) &&
      tokens.find((t) => text.startsWith(t.text, at) && !continuesName(text[at + t.text.length]));
    if (hit) {
      out += text.slice(from, at) + hit.becomes;
      from = at + hit.text.length;
      at = text.indexOf('@', from);
    } else {
      at = text.indexOf('@', at + 1);
    }
  }
  return out + text.slice(from);
}
