// The viewer's icons (liveworkspace/docs/specs/006-media/file-viewer.md "What it shows"), on the shared house glyph.
import type { ComponentType } from 'react';
import {
  lucideCheck,
  lucideChevronDown,
  lucideChevronUp,
  lucideCopy,
  lucideDownload,
  lucideExternalLink,
  lucideEye,
  lucideFile,
  lucideFileArchive,
  lucideFileCode,
  lucideFileSpreadsheet,
  lucideFileText,
  lucideFilm,
  lucideFolderInput,
  lucideImage,
  lucideInfo,
  lucideLink,
  lucideLock,
  lucideMaximize2,
  lucideMinimize2,
  lucideMinus,
  lucideMusic,
  lucidePanelLeft,
  lucidePause,
  lucidePencil,
  lucidePlay,
  lucidePlus,
  lucidePresentation,
  lucideRotateCw,
  lucideSearch,
  lucideShare2,
  lucideTextWrap,
  lucideTrash2,
  lucideUsers,
  lucideVolume2,
  lucideVolumeX,
  lucideX,
} from '@liveworkspace/icons/lucide';
import type { FileGlyph } from '@liveworkspace/files';
import { lucideGlyph, type IconProps } from '@liveworkspace/ui';

export type Icon = ComponentType<IconProps>;

export const CheckIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideCheck, 18);
export const DownIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideChevronDown, 18);
export const UpIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideChevronUp, 18);
export const CopyIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideCopy, 18);
export const DownloadIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideDownload, 18);
export const NewTabIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideExternalLink, 18);
export const EyeIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideEye, 12);
export const MoveIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideFolderInput, 18);
export const InfoIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideInfo, 18);
export const LinkIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideLink, 18);
export const LockIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideLock, 18);
export const FullIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideMaximize2, 18);
export const LeaveFullIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideMinimize2, 18);
export const MinusIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideMinus, 18);
export const PagesIcon: Icon = /* @__PURE__ */ lucideGlyph(lucidePanelLeft, 18);
export const PauseIcon: Icon = /* @__PURE__ */ lucideGlyph(lucidePause, 22);
export const PencilIcon: Icon = /* @__PURE__ */ lucideGlyph(lucidePencil, 18);
export const PlayIcon: Icon = /* @__PURE__ */ lucideGlyph(lucidePlay, 22);
export const PlusIcon: Icon = /* @__PURE__ */ lucideGlyph(lucidePlus, 18);
export const AgainIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideRotateCw, 17);
export const SearchIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideSearch, 18);
export const ShareIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideShare2, 18);
export const WrapIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideTextWrap, 18);
export const TrashIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideTrash2, 18);
export const UsersIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideUsers, 16);
export const SoundIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideVolume2, 20);
export const MutedIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideVolumeX, 20);
export const CloseIcon: Icon = /* @__PURE__ */ lucideGlyph(lucideX, 16);

const Text: Icon = /* @__PURE__ */ lucideGlyph(lucideFileText, 17);

/** A file's sign. */
export const FILE_ICONS: Record<FileGlyph, Icon> = {
  image: /* @__PURE__ */ lucideGlyph(lucideImage, 17),
  pdf: Text,
  video: /* @__PURE__ */ lucideGlyph(lucideFilm, 17),
  audio: /* @__PURE__ */ lucideGlyph(lucideMusic, 17),
  code: /* @__PURE__ */ lucideGlyph(lucideFileCode, 17),
  text: Text,
  sheet: /* @__PURE__ */ lucideGlyph(lucideFileSpreadsheet, 17),
  document: Text,
  slides: /* @__PURE__ */ lucideGlyph(lucidePresentation, 17),
  archive: /* @__PURE__ */ lucideGlyph(lucideFileArchive, 17),
  file: /* @__PURE__ */ lucideGlyph(lucideFile, 17),
};
