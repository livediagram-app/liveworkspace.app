// The server half of the name cap (each product's name-length.md): every item
// and tab name an api stores passes through here, so API-token
// callers, MCP tools and copies meet the same NAME_MAX_LENGTH the editor applies.

import { NAME_MAX_LENGTH, truncateName } from '@liveworkspace/model-core/names';

// Shortens a new or changed name with the shared truncateName. A name sent back
// identical to the stored one is left alone, so an autosave or reorder echoing
// a pre-cap over-long name never rewrites it (no retro-truncation).
export function capStoredName(
  incoming: string,
  stored: string | null,
  // What the log line calls it: the product's item, or `tab`.
  kind: string,
): string {
  if (stored !== null && incoming === stored) return incoming;
  const capped = truncateName(incoming);
  // Log only a real cut: past the cap once whitespace is collapsed the way
  // truncateName collapses it. Tidying spaces alone is not worth a line.
  const collapsed = [...incoming.replace(/\s+/gu, ' ').trim()].length;
  if (collapsed > NAME_MAX_LENGTH) {
    console.info(`[names] capped ${kind} name`, [...incoming].length, [...capped].length);
  }
  return capped;
}

// A tab-scoped link's whole-tab save keeps the file name stored beside a connected tab's own name, or none when none is
// stored (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): it is structure, as the name is.
// Changes `body` in place; for a tab type that does not name the field, which a save still carries through.
export function keepStoredTargetName(body: object, stored: object): void {
  const next = body as { targetName?: unknown };
  const { targetName } = stored as { targetName?: unknown };
  if (targetName === undefined) delete next.targetName;
  else next.targetName = targetName;
}
