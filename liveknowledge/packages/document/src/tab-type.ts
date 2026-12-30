// The Tab type (docs/specs/006-document/document-structure.md): the one every document product shares
// (@liveworkspace/document-model/tab-type) over this product's elements, with its pages and its own fields. Re-exported
// from the package root (./index).
import type { Tab as DocumentTab } from '@liveworkspace/document-model/tab-type';
import type { TabId } from '@liveworkspace/model-core/basics';
import type { Element } from './element-union';
import type { Page, PageArrangement, PageOrientation } from './page';
import type { TabCover } from './page-cover';
import type { TabDraft } from './page-draft';
import type { TabIcon } from './page-icon';

/** A page's knowledge fields as stored. Every one is optional: absent is no owner, never verified, not in context.
 *  When a verified page's review comes due is the knowledgebase's (`KnowledgeSettings.reviewEvery`), not the page's. */
export type TabKnowledge = {
  owner?: string;
  verifiedAt?: number;
  verifiedBy?: string;
  context?: true;
  approval?: PageApproval;
};

/** A page's approval (docs/specs/030-knowledgebase/approval.md "The field"): asked for, then approved or rejected
 *  by someone else. Written only by the api's approval route. */
export type PageApprovalState = 'pending' | 'approved' | 'rejected';
export type PageApproval = {
  state: PageApprovalState;
  /** The account that asked: a person's, or an agent token's person. */
  requestedBy: string;
  requestedAt: number;
  /** The agent's name, when an agent asked. */
  requestedByAgent?: string;
  /** The asker's name as their profile said it then, so a reader the editor cannot name still sees who. */
  requestedByName?: string;
  decidedBy?: string;
  decidedAt?: number;
  decidedByName?: string;
  /** A rejection's note, up to 500 characters. */
  note?: string;
};

export type Tab = DocumentTab<Element> & {
  // The page this page sits under in the page tree (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The
  // page tree"): a tab id of the same knowledgebase. Absent is the top level; so is a parent that no longer exists,
  // or one that would close a cycle (read via `pageParents`, page-tree.ts). Stored in the tab's body and synced in
  // a `tab-meta` patch, as its name is.
  parent?: TabId;
  // The page's knowledge fields (docs/specs/030-knowledgebase/verification.md "The fields", insights.md "Always
  // in Context"): who vouches for it, when they last did, how often it is reviewed, and whether every agent is
  // handed it. Written only by the api's knowledge routes (Verify, the Page Health card), read through
  // `parseKnowledgeFields` (@liveknowledge/knowledge), and synced in a `tab-meta` patch, as the name is.
  knowledge?: TabKnowledge;
  // The page's cover (docs/specs/030-knowledgebase/page-surface.md "The cover"): a picture, a theme gradient or an animated background across the
  // top of the page. Settled on every read (`withSettledCover`), synced in a `tab-meta` patch, as the name is.
  cover?: TabCover;
  // The page's icon (docs/specs/030-knowledgebase/page-surface.md "The page icon"): an emoji or a line-art catalogue
  // icon, above the Title and before the page's name in the tree. Settled on every read (`withSettledIcon`), synced
  // in a `tab-meta` patch, as the cover is.
  icon?: TabIcon;
  // The labels the page carries (docs/specs/030-knowledgebase/page-surface.md "Page labels"): ids of the
  // knowledgebase's labels (`KnowledgeSettings.labels`). Settled on every read (`withSettledLabels`), synced in a
  // `tab-meta` patch, as the icon is.
  labels?: string[];
  // Pages mode's pages (docs/specs/007-editor/pages-mode.md "The pages"): the A4 sheets,
  // in row order, each portrait or landscape, that everyone lays the tab out on. Absent = one page
  // (read via `pagesOf`).
  pages?: Page[];
  // The page's open draft's record (docs/specs/030-knowledgebase/editing.md): who last changed the draft, when, its
  // height and the saved blocks it was made from. Its writing is `articles.draft` (page-draft.ts); read via
  // `draftOf`. Synced in a `tab-meta` patch, never sent to a session that cannot edit.
  draft?: TabDraft;
  // Legacy: a single page's orientation, from before multiple pages. Read as one page when `pages`
  // is absent; dropped the first time the pages change (`withPages`).
  pageOrientation?: PageOrientation;
  // How the tab's pages stand (docs/specs/007-editor/pages-mode.md "Stacked or side by side"): `stack`, one page in
  // front and the rest fanned behind it, or `row`, side by side. Absent, side by side: read via
  // `tabStacksPages`.
  pageArrangement?: PageArrangement;
};
