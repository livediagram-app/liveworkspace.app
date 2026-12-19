// What the page panel can do to a Pages tab's pages (docs/specs/007-editor/pages-mode.md), as pageEdits (page-edits.ts)
// builds it: each a tab edit, refused on a locked page. The edits every paged editor shares (lock, turn, resize,
// rename, paint, move and delete a page) are SharedPageEdits (@liveworkspace/workbench/hooks/editor/page-edits); these
// are this editor's own. Split out of page-edits.ts, which re-exports it.

import type { Page, PageKind, WireframeDeviceId, WireframeDevicePatch } from '@livedesign/design';
import type { SharedPageEdits } from '@liveworkspace/workbench/hooks/editor/page-edits';
import type { PageLayoutId } from '@livedesign/templates';
import type { LayoutPreviewAsk } from '@liveworkspace/workbench/lib/layout-preview-settle';
import { type BackgroundCopyEdits } from './pages-background-copy-edits';
import type { BulkCreateEdits } from './bulk-create-edits';

export type PageEdits = SharedPageEdits<Page> &
  BackgroundCopyEdits & {
    // Absent at the page limit. A wireframe page takes the device chosen for it. Right after the page someone is on
    // (pages-mode.md "Adding a page"), else last.
    addPage?: (kind: PageKind, device?: WireframeDeviceId) => void;
    // Another page like this one, right after it (the + beside a page): its kind and shape, a
    // wireframe page's device and frame too. Absent at the page limit.
    // Right after `after` (Contents' page here) when given, else right after `pageId`.
    addPageLike?: (pageId: string, after?: string) => void;
    // A photo page added after a page (else at the end), of a picture's size, gone to: answers its id
    // (Edit as Photo, docs/specs/031-photo/photo-pages.md "Making a photo page"). Absent at the page
    // limit and on a tab not of photos ("One kind a tab").
    addPhotoPage?: (
      after: string | null,
      size?: { width: number; height: number },
    ) => string | null;
    // The first page's kind chosen while it is the only page and empty (its own choice cards).
    choosePageKind: (pageId: string, kind: PageKind, device?: WireframeDeviceId) => void;
    // A wireframe page's orientation, frame look or system bars; its device is fixed once made
    // (docs/specs/007-editor/wireframe-pages.md "Choosing the device").
    setDevice: (pageId: string, patch: WireframeDevicePatch) => void;
    duplicatePage?: (pageId: string) => void;
    // Whether a page's copy fits under the page limit.
    canDuplicate: (pageId: string) => boolean;
    // A Fit to Content page split into one page per cluster of its content, nothing scaled
    // (docs/specs/007-editor/pages-mode.md "Split Into Pages").
    splitPage: (pageId: string) => void;
    // Puts a layout onto the page in place of everything on it (the panel asks first when there is
    // anything to replace).
    // Resolves once the layout is placed (its builders load on the first apply).
    applyLayout: (pageId: string, layout: PageLayoutId) => Promise<void>;
    // A layout tile hovered (a pointer) or focused: the page drawn with the layout placed, exactly as applyLayout lands
    // it (the canvas draws it in place of the tab's elements, writing nothing); null puts it back.
    previewLayout: (pageId: string, layout: PageLayoutId | null, how?: LayoutPreviewAsk) => void;
    // Blank chosen on the page's Start From a Layout card: the card is not offered there again.
    startBlank: (pageId: string) => void;
    // Bulk Create's fields and run (docs/specs/007-editor/bulk-create.md).
    bulk?: BulkCreateEdits;
  };
