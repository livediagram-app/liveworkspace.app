// The sign a file is drawn with where it has no picture to show (liveworkspace/docs/specs/004-index/linked-files.md "What is
// drawn"), as icon primitives: the canvas and every export draw the same one.
import type { IconPrim } from '@liveworkspace/icons';
import {
  lucideFile,
  lucideFileArchive,
  lucideFileCode,
  lucideFileSpreadsheet,
  lucideFileText,
  lucideFilm,
  lucideImage,
  lucideMusic,
  lucidePresentation,
} from '@liveworkspace/icons/lucide';
import { fileGlyph, type FileGlyph, type FileGroup } from '@liveworkspace/files/kinds';

const SIGNS: Record<FileGlyph, readonly IconPrim[]> = {
  image: lucideImage,
  pdf: lucideFileText,
  text: lucideFileText,
  document: lucideFileText,
  video: lucideFilm,
  audio: lucideMusic,
  slides: lucidePresentation,
  sheet: lucideFileSpreadsheet,
  code: lucideFileCode,
  archive: lucideFileArchive,
  file: lucideFile,
};

export const linkedFileSign = (name: string, group: FileGroup): readonly IconPrim[] =>
  SIGNS[fileGlyph(name, group)];
