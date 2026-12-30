// Screen links and back links (docs/specs/007-editor/wireframe-pages.md "Clickable prototypes"): an element's link to
// another page of its own tab, or back to the screen shown before, with how the screen changes. Pure: the stored
// shape, its check at the trust boundary, and how a link resolves against the tab's pages, so a link to a deleted
// page reads as broken everywhere and never throws.
import { isRecord } from '@liveworkspace/model-core/is-record';

// How a screen link changes screens: absent reads as instant.
export const PAGE_LINK_TRANSITIONS = ['instant', 'slide', 'dissolve'] as const;
export type PageLinkTransition = (typeof PAGE_LINK_TRANSITIONS)[number];

// The longest page id a screen link stores. A page id is `page-` and 8 hex characters (nextPageId), or `page-1`;
// a stored or imported one may be longer, never this long.
export const PAGE_LINK_ID_MAX = 64;

export type PageLink = { kind: 'page'; pageId: string; transition?: PageLinkTransition };
export type BackLink = { kind: 'back'; transition?: PageLinkTransition };
export type ScreenLink = PageLink | BackLink;

export function isPageLinkTransition(value: unknown): value is PageLinkTransition {
  return (PAGE_LINK_TRANSITIONS as readonly unknown[]).includes(value);
}

export const SCREEN_LINK_RULE =
  `a screen link { kind: "page", pageId (1 to ${PAGE_LINK_ID_MAX} characters), transition? } or ` +
  `a back link { kind: "back", transition? }; transition one of ${PAGE_LINK_TRANSITIONS.join(', ')}`;

// The stored `link` field's check. Only the screen kinds are checked: the other kinds were never checked at the
// boundary, and stored designs carry them in every older form, so they stay as lenient as they were.
export function isWellFormedLinkField(value: unknown): boolean {
  if (!isRecord(value)) return true;
  if (value.kind !== 'page' && value.kind !== 'back') return true;
  if (value.transition !== undefined && !isPageLinkTransition(value.transition)) return false;
  if (value.kind === 'back') return true;
  return (
    typeof value.pageId === 'string' &&
    value.pageId.length > 0 &&
    value.pageId.length <= PAGE_LINK_ID_MAX
  );
}
