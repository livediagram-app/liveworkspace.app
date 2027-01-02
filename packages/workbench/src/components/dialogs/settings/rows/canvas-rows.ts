// The canvas rows of the editors that place elements freely (livediagram, livedocuments, livedesign and livehuddle).
import {
  readUnusedImageChoice,
  withUnusedImageChoice,
  type UnusedImageChoice,
} from '../../../../lib/unused-image-choice';
import { onByDefault } from '../settings-row-kit';

export const ALIGNMENT_GUIDES_ROW = {
  kind: 'toggle',
  key: 'alignmentGuides',
  keywords: 'snap lines smart guides align',
  section: 'Canvas',
  illustration: 'alignmentGuides',
  label: 'Alignment Guides',
  description: 'Snap lines while you move or resize, so elements line up with their neighbours.',
  helpArticle: 'alignmentGuides',
  ...onByDefault('alignmentGuides'),
  event: { category: 'UI', on: 'AlignmentGuidesOn', off: 'AlignmentGuidesOff' },
} as const;

export const UNUSED_IMAGE_CHOICE_ROW = {
  // each product's docs/specs/009-elements/images.md "Deleting an unused picture": one setting in every app, also set by the
  // offer's Remember My Choice.
  kind: 'choice',
  key: 'unusedImageChoice',
  keywords: 'image picture photo delete remove storage gallery unused remember ask keep prompt',
  section: 'Canvas',
  label: 'When I Delete an Unused Image',
  description:
    'After you delete an image nothing else uses: ask whether to delete it from storage too, always delete it from storage, or always keep it.',
  options: [
    { id: 'ask', label: 'Ask Every Time' },
    { id: 'delete', label: 'Always Delete' },
    { id: 'keep', label: 'Always Keep' },
  ],
  read: readUnusedImageChoice,
  write: <P extends Parameters<typeof readUnusedImageChoice>[0]>(p: P, v: string): P =>
    withUnusedImageChoice(p, v as UnusedImageChoice),
  event: { category: 'UI', changed: 'UnusedImages' },
} as const;
