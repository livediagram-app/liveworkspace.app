// What kind of thing a file is (liveworkspace/docs/specs/006-media/files.md "Types"): which viewer opens it, and the word
// and the sign the Explorer gives it. `FileGroup` is settled by the service from the file's first bytes (sniff.ts); the
// word may say more, from the name's extension, and is only ever a word.

import { extensionOf } from './names';

/** How a file opens: its own viewer, or `other`, the Download card. */
export const FILE_GROUPS = ['image', 'pdf', 'video', 'audio', 'text', 'other'] as const;
export type FileGroup = (typeof FILE_GROUPS)[number];
export const isFileGroup = (value: unknown): value is FileGroup =>
  typeof value === 'string' && (FILE_GROUPS as readonly string[]).includes(value);

/** The sign a file with no picture of its own is drawn with. */
export type FileGlyph =
  | 'image'
  | 'pdf'
  | 'video'
  | 'audio'
  | 'code'
  | 'text'
  | 'sheet'
  | 'document'
  | 'slides'
  | 'archive'
  | 'file';

const set = (list: string): ReadonlySet<string> => new Set(list.split(' '));
const SHEETS = set('xlsx xls xlsm xlsb ods numbers csv tsv');
const DOCUMENTS = set('docx doc odt rtf pages dotx');
const SLIDES = set('pptx ppt odp key potx');
const ARCHIVES = set('zip rar 7z tar gz tgz bz2 xz');
const IMAGES = set('heic heif tif tiff bmp ico psd svg ai eps raw dng');
const VIDEOS = set('mp4 mov webm mkv avi m4v wmv');
const AUDIO = set('mp3 m4a wav ogg oga opus flac aac aiff wma');
const CODE = set(
  'json jsonc json5 js mjs cjs jsx ts mts cts tsx css scss less html htm xml svg yaml yml toml ini env sh bash zsh ps1 bat py rb php java kt swift go rs c h cpp hpp cc cs sql r lua pl scala dart vue svelte graphql gql proto tf ipynb diff patch dockerfile makefile gradle',
);
const TEXT = set('txt md markdown mdx log csv tsv srt vtt tex rst adoc');

/** Whether a name's extension is one whose text is shown as code, in a fixed-width face with its words coloured. */
export const isCodeName = (name: string): boolean => CODE.has(extensionOf(name).toLowerCase());
/** Whether a name says its file is text: with bytes that read as text, it is shown. */
export const isTextName = (name: string): boolean =>
  isCodeName(name) || TEXT.has(extensionOf(name).toLowerCase());

/** The sign for a file: by its group where that says it, else by its extension. */
export function fileGlyph(name: string, group: FileGroup): FileGlyph {
  const ext = extensionOf(name).toLowerCase();
  if (group === 'image' || group === 'pdf' || group === 'video' || group === 'audio') return group;
  if (SHEETS.has(ext)) return 'sheet';
  if (group === 'text') return isCodeName(name) ? 'code' : 'text';
  if (DOCUMENTS.has(ext)) return 'document';
  if (SLIDES.has(ext)) return 'slides';
  if (ARCHIVES.has(ext)) return 'archive';
  if (ext === 'pdf') return 'pdf';
  if (IMAGES.has(ext)) return 'image';
  if (VIDEOS.has(ext)) return 'video';
  if (AUDIO.has(ext)) return 'audio';
  if (CODE.has(ext)) return 'code';
  return 'file';
}

const GLYPH_WORD: Record<Exclude<FileGlyph, 'file'>, string> = {
  image: 'Image',
  pdf: 'PDF',
  video: 'Video',
  audio: 'Audio',
  code: 'Code',
  text: 'Text',
  sheet: 'Spreadsheet',
  document: 'Word document',
  slides: 'Slides',
  archive: 'Archive',
};

/** The one word a card says ("PDF", "Image", "Spreadsheet", "SKP file"). */
export function fileWord(name: string, group: FileGroup): string {
  const glyph = fileGlyph(name, group);
  if (glyph !== 'file') return GLYPH_WORD[glyph];
  const ext = extensionOf(name);
  return ext ? `${ext.toUpperCase()} file` : 'File';
}

const LONG_WORD: Partial<Record<FileGlyph, string>> = {
  image: 'image',
  video: 'video',
  audio: 'audio',
};
const EXT_AS_SAID: Record<string, string> = {
  jpg: 'JPEG',
  webm: 'WebM',
  webp: 'WebP',
  tif: 'TIFF',
};

/** The type as its Details say it ("JPEG image", "M4A audio", "PDF"). */
export function fileTypeLine(name: string, group: FileGroup): string {
  const word = LONG_WORD[fileGlyph(name, group)];
  const ext = extensionOf(name).toLowerCase();
  if (!word || !ext) return fileWord(name, group);
  return `${EXT_AS_SAID[ext] ?? ext.toUpperCase()} ${word}`;
}

const KB = 1024;
const MB = KB * 1024;

/** A size as people read it: "86 KB", "2.8 MB", "38 MB". In 1,024s, as Largest File is set, so a file of exactly the cap
 *  reads "50 MB". */
export function fileSize(bytes: number): string {
  if (bytes < KB) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  if (bytes < 999.5 * KB) return `${Math.round(bytes / KB)} KB`;
  const mb = bytes / MB;
  if (mb < 999.5) return `${mb < 9.95 ? trimmed(mb) : Math.round(mb)} MB`;
  return `${trimmed(mb / KB)} GB`;
}
const trimmed = (n: number): string => n.toFixed(1).replace(/\.0$/, '');

/** A length in time: "1:42", "1:02:03". */
export function fileClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1_000));
  const s = String(total % 60).padStart(2, '0');
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3_600);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
