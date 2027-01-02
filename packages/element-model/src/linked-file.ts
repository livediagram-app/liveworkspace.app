// A linked file (liveworkspace/docs/specs/004-index/linked-files.md): an image element showing a file of the Explorer's.
// It keeps the file's id, and what the file said of itself when it was placed, for drawing before it is read and for
// whoever can't open it. Never a copy of its bytes, never an address. Pure, and free of the index client.
import {
  fileClock,
  fileSize,
  isFileGroup,
  FILE_GROUPS,
  type FileGroup,
} from '@liveworkspace/files/kinds';
import type { FieldCheck } from '@liveworkspace/model-core/validate-primitives';
import { cutText } from '@liveworkspace/model-core/text-cut';

export type LinkedFile = {
  id: string;
  name: string;
  group: FileGroup;
  // An image's or a video's own size.
  width?: number;
  height?: number;
  // A PDF's.
  pages?: number;
  // A sound's or a video's length.
  durationMs?: number;
  // In bytes.
  size?: number;
};

// A name as the Explorer keeps one (@liveworkspace/files FILE_NAME_MAX, an item title's cap).
export const LINKED_FILE_NAME_MAX = 200;
// The index's item id shape (@liveworkspace/index-client).
const ITEM_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** The id of a link that names no file: what a Community post or a copy of one keeps, drawn as gone and never asked for. */
export const NO_LINKED_FILE = 'none';

// Each number a file says of itself, and the most it may be.
const NUMBERS = {
  width: 1_000_000,
  height: 1_000_000,
  pages: 1_000_000,
  durationMs: 1_000 * 60 * 60 * 24 * 30,
  size: Number.MAX_SAFE_INTEGER,
} as const;
type NumberField = keyof typeof NUMBERS;
const NUMBER_FIELDS = Object.keys(NUMBERS) as NumberField[];

const isCount = (v: unknown, max: number, min = 1): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

export function isLinkedFile(v: unknown): v is LinkedFile {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const { id, name, group, ...rest } = v as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    ITEM_ID.test(id) &&
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= LINKED_FILE_NAME_MAX &&
    isFileGroup(group) &&
    Object.entries(rest).every(
      ([key, n]) =>
        Object.hasOwn(NUMBERS, key) &&
        isCount(n, NUMBERS[key as NumberField], key === 'size' ? 0 : 1),
    )
  );
}

export const LINKED_FILE_CHECK: FieldCheck = {
  field: 'linkedFile',
  valid: isLinkedFile,
  rule: `{ id, name, group }, the name at most ${LINKED_FILE_NAME_MAX} characters, the group one of ${FILE_GROUPS.join(', ')}, with only width, height, pages, durationMs and size beside them, whole numbers`,
};

/** The link an element keeps for a file, from what the Explorer says of it: null when it names no file it could keep. */
export function linkedFileOf(
  file: { id: string; name: string; group: FileGroup } & Partial<Record<NumberField, number>>,
): LinkedFile | null {
  const out: LinkedFile = {
    id: file.id,
    name: cutText(file.name, LINKED_FILE_NAME_MAX) || 'File',
    group: file.group,
  };
  for (const key of NUMBER_FIELDS) {
    const n = file[key];
    const whole = typeof n === 'number' ? Math.round(n) : undefined;
    if (isCount(whole, NUMBERS[key])) out[key] = whole;
  }
  return isLinkedFile(out) ? out : null;
}

type MaybeLinked = { type: string; linkedFile?: unknown };

/** The file an element shows, or null: only an image element's, and only a link that holds. */
export function linkedFileIn(el: object): LinkedFile | null {
  const { type, linkedFile } = el as MaybeLinked;
  return type === 'image' && isLinkedFile(linkedFile) ? linkedFile : null;
}

/** Whether a linked file is drawn as a picture is (no frame): a photo. */
export const isLinkedPicture = (file: Pick<LinkedFile, 'group'>): boolean => file.group === 'image';

/** The one fact the name row says at its end: a PDF's pages, a film's or a sound's length, a photo's size in pixels,
 *  else its size. '' when it said nothing of itself. */
export function linkedFileFact(file: Omit<LinkedFile, 'id' | 'name'>): string {
  if (file.pages)
    return file.pages === 1 ? '1 page' : `${file.pages.toLocaleString('en-GB')} pages`;
  if (file.durationMs) return fileClock(file.durationMs);
  if (file.group === 'image' && file.width && file.height) return `${file.width} × ${file.height}`;
  return file.size === undefined ? '' : fileSize(file.size);
}

// What an export asks its picture resolver for (ResolveImageHref), in place of a gallery id, which has no colon.
const HREF_PREFIX = 'file:';
export const linkedFileHrefKey = (id: string): string => `${HREF_PREFIX}${id}`;

/** The files a tab shows, once each, for an export to fetch. */
export function linkedFilesIn(elements: readonly object[]): LinkedFile[] {
  const found = new Map<string, LinkedFile>();
  for (const el of elements) {
    const file = linkedFileIn(el);
    if (file && file.id !== NO_LINKED_FILE && !found.has(file.id)) found.set(file.id, file);
  }
  return [...found.values()];
}

// ---------- Placing (linked-files.md "The size it lands at") ------------------------------------------------------------

export const LINKED_PICTURE_MAX_WIDTH = 320;
export const LINKED_PICTURE_MAX_HEIGHT = 400;
/** The name row's height, in canvas px. */
export const LINKED_FILE_ROW = 28;
const LINKED_PDF_SIZE = { width: 300, height: 380 };
const LINKED_OTHER_SIZE = { width: 300, height: 220 };
const LINKED_ARTICLE_FRAME = { width: 420, height: 300 };
// Nothing lands too small to take hold of, nor a picture with no size of its own flat.
const SMALLEST = 48;
const UNSAID_PICTURE = { width: 320, height: 240 };

type Size = { width: number; height: number };
type Sized = Pick<LinkedFile, 'group' | 'width' | 'height'>;

const within = (own: Size, maxWidth: number, maxHeight: number): Size => {
  const s = Math.min(1, maxWidth / own.width, maxHeight / own.height);
  return {
    width: Math.max(SMALLEST, Math.round(own.width * s)),
    height: Math.max(SMALLEST, Math.round(own.height * s)),
  };
};

const ownSize = (file: Sized): Size =>
  file.width && file.height ? { width: file.width, height: file.height } : UNSAID_PICTURE;

/** The size a file lands at on a canvas. `scale` enlarges it for a page drawn larger than a canvas is read at. */
export function linkedFileSize(file: Sized, scale = 1): Size {
  const at = (s: Size): Size => ({
    width: Math.round(s.width * scale),
    height: Math.round(s.height * scale),
  });
  if (file.group === 'image')
    return at(within(ownSize(file), LINKED_PICTURE_MAX_WIDTH, LINKED_PICTURE_MAX_HEIGHT));
  if (file.group === 'pdf') return at(LINKED_PDF_SIZE);
  if (file.group === 'video') {
    const film = within(ownSize(file), LINKED_PICTURE_MAX_WIDTH, LINKED_PICTURE_MAX_HEIGHT);
    return at({ width: Math.max(220, film.width), height: film.height + LINKED_FILE_ROW });
  }
  return at(LINKED_OTHER_SIZE);
}

// How wide a page's content is when it is read at a canvas's size.
const PAGE_WIDTH = 800;
/** The scale a file lands at on a page whose content is `width` across: a slide's is read from further off. */
export const linkedFilePageScale = (width: number): number =>
  Math.min(3, Math.max(0.4, width / PAGE_WIDTH));

/** The size a file lands at in an article whose writing is `column` wide. */
export function linkedFileArticleSize(file: Sized, column: number): Size {
  if (file.group === 'image') {
    const own = ownSize(file);
    return {
      width: column,
      height: Math.max(SMALLEST, Math.round((column * own.height) / own.width)),
    };
  }
  return {
    width: Math.min(column, LINKED_ARTICLE_FRAME.width),
    height: LINKED_ARTICLE_FRAME.height,
  };
}

type PictureFields = {
  type: 'image';
  width: number;
  height: number;
  imageId: string | null;
  linkedFile?: LinkedFile;
  naturalWidth?: number;
  naturalHeight?: number;
  aspectLocked?: boolean;
  alt?: string;
  credit?: unknown;
  crop?: unknown;
  originalImageId?: string;
  heroCaption?: unknown;
};

/** An image element showing `file`, whatever it showed before: everything that described the old picture goes. Its box is
 *  left as it is but for `size`, when one is given. */
export function withLinkedFile<E extends PictureFields>(el: E, file: LinkedFile, size?: Size): E {
  const {
    naturalWidth: _w,
    naturalHeight: _h,
    alt: _alt,
    credit: _credit,
    crop: _crop,
    originalImageId: _original,
    heroCaption,
    ...rest
  } = el;
  const picture = isLinkedPicture(file);
  return {
    ...rest,
    ...size,
    // Words over a photo; a frame has its name row.
    ...(picture && heroCaption ? { heroCaption } : {}),
    imageId: null,
    linkedFile: file,
    aspectLocked: picture,
    ...(picture && file.width && file.height
      ? { naturalWidth: file.width, naturalHeight: file.height }
      : {}),
  } as E;
}

/** Replace: the same place and width. A photo's height follows its own shape; a frame keeps the box, but never one too
 *  low to hold its name row and something under it. */
export function replaceLinkedFile<E extends PictureFields>(el: E, file: LinkedFile): E {
  if (isLinkedPicture(file)) {
    const own = ownSize(file);
    const height = Math.max(1, Math.round((el.width * own.height) / own.width));
    return withLinkedFile(el, file, { width: el.width, height });
  }
  return withLinkedFile(el, file, {
    width: el.width,
    height: Math.max(el.height, LINKED_FILE_ROW * 4),
  });
}
