import type { ReactElement } from 'react';
import type { TemplateKind } from '@livehuddle/templates';
import { spacePreview } from '@liveworkspace/template-previews/space-preview';
import { templatePreviewGroup26 } from './template-preview-26';
import { templatePreviewGroup27 } from './template-preview-27';
import { templatePreviewGroup29 } from './template-preview-29';
import { templatePreviewGroup30 } from './template-preview-30';
import { templatePreviewGroup32 } from './template-preview-32';
import { templatePreviewGroup33 } from './template-preview-33';

// Static SVG preview tiles, one branch per TemplateKind, rendered by the
// editor's template picker and the marketing site's template gallery
// (docs/specs/019-marketing/marketing-site.md). Pure-render presentational markup, no hooks. Each branch is
// independent of the rest: adding a new template kind means appending one
// switch case in a group file plus adding the kind to TEMPLATES in
// @livehuddle/templates; template-preview.test.ts fails until both exist.

// The per-kind SVGs are split across group files (each a switch returning null for kinds it doesn't own) to keep every
// file under the ~1000-line budget; we try each group in turn. The Blank Space, the first Spaces and the Document Room
// are drawn in the shared package (`spacePreview`), as Settings › Calls shows them in every app
// (liveworkspace/docs/specs/004-index/item-calls.md "The room behind a new Meeting"). Group 26 draws the five Spaces
// after the Campus ones, group 27 the Games Rooms, the Homes and the Music Hall,
// group 29 the Interview Suite, the Client Lounge, the Classroom and the Hackathon Hall, group 30 the Art Gallery and
// the Wellness Studio, group 32 the seven Spaces the immersive pass added and
// group 33 the sites it rebuilt round water, rails and roads, both drawn from their builders' plans;
// the other groups left with their templates (docs/specs/007-editor/templates-by-mode.md "The catalogue").
export function TemplatePreview({ kind }: { kind: TemplateKind }): ReactElement | null {
  return (
    spacePreview(kind) ??
    templatePreviewGroup26(kind) ??
    templatePreviewGroup27(kind) ??
    templatePreviewGroup29(kind) ??
    templatePreviewGroup30(kind) ??
    templatePreviewGroup32(kind) ??
    templatePreviewGroup33(kind)
  );
}
