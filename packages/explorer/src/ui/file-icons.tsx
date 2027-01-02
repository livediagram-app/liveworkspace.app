// The signs a file is drawn with where it has no picture of its own (one-explorer.md "Files"): lucide shapes on the
// Explorer's own glyph, like every other icon here.

import type { FileGlyph } from '@liveworkspace/files';
import type { ReactNode } from 'react';
import { FileTextIcon, ImageIcon, lucide } from './icons';

const SHEET = (
  <>
    <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2z" />
    <path d="M14 2v5a1 1 0 0 0 1 1h5" />
  </>
);

const FilmIcon = lucide(
  <>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M7 3v18M3 7.5h4M3 12h18M3 16.5h4M17 3v18M17 7.5h4M17 16.5h4" />
  </>,
  16,
);
const MusicIcon = lucide(
  <>
    <path d="M9 18V5l12-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="18" cy="16" r="3" />
  </>,
  16,
);
const CodeIcon = lucide(
  <>
    {SHEET}
    <path d="M10 12.5 8 15l2 2.5M14 12.5l2 2.5-2 2.5" />
  </>,
  16,
);
const SpreadsheetIcon = lucide(
  <>
    {SHEET}
    <path d="M8 13h2M14 13h2M8 17h2M14 17h2" />
  </>,
  16,
);
const SlidesIcon = lucide(
  <>
    <path d="M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" />
    <path d="m7 21 5-5 5 5" />
  </>,
  16,
);
const ArchiveFileIcon = lucide(
  <>
    {SHEET}
    <path d="M10 7v1M10 11v1" />
    <circle cx="10" cy="16" r="2" />
  </>,
  16,
);
const PlainFileIcon = lucide(SHEET, 16);

export const FILE_GLYPHS: Record<
  FileGlyph,
  (props: { size?: number; className?: string }) => ReactNode
> = {
  image: ImageIcon,
  pdf: FileTextIcon,
  video: FilmIcon,
  audio: MusicIcon,
  code: CodeIcon,
  text: FileTextIcon,
  sheet: SpreadsheetIcon,
  document: FileTextIcon,
  slides: SlidesIcon,
  archive: ArchiveFileIcon,
  file: PlainFileIcon,
};

export const PlayIcon = lucide(<path d="m6 3 14 9-14 9z" />, 16);
