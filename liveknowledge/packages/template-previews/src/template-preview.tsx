import type { ReactElement } from 'react';
import type { TemplateKind } from '@liveknowledge/templates';
import { templatePreviewGroup5 } from './template-preview-5';
import { templatePreviewGroup20 } from './template-preview-20';
import { templatePreviewGroup25 } from './template-preview-25';
import { templatePreviewGroup27 } from './template-preview-27';
import { templatePreviewGroup28 } from './template-preview-28';

// Static SVG preview tiles, one branch per TemplateKind, rendered by the
// editor's template picker and the marketing site's template gallery
// (docs/specs/019-marketing/marketing-site.md). Pure-render presentational markup, no hooks. Each branch is
// independent of the rest: adding a new template kind means appending one
// switch case in a group file plus adding the kind to TEMPLATES in
// @liveknowledge/templates; template-preview.test.ts fails until both exist.

// The per-kind SVGs are split across the template-preview-<n>.tsx groups (each a
// switch returning null for kinds it doesn't own) to keep every file under the
// ~1000-line budget; we try each group in turn.
export function TemplatePreview({ kind }: { kind: TemplateKind }): ReactElement | null {
  return (
    templatePreviewGroup5(kind) ??
    templatePreviewGroup20(kind) ??
    templatePreviewGroup25(kind) ??
    templatePreviewGroup27(kind) ??
    templatePreviewGroup28(kind)
  );
}
