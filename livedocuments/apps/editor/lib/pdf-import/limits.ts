// Every number PDF import uses (docs/specs/020-import-export/pdf-import.md; the blueprint's "Constants and
// configuration").

import { MAX_PAGES } from '@livedocuments/document';
import {
  IMPORT_IMAGE_CONCURRENCY,
  IMPORT_IMAGE_MAX_EDGE_PX,
} from '@liveworkspace/workbench/lib/import-images/constants';
import { OFFICE_MAX_FILE_BYTES } from '@liveworkspace/office-files/limits';

/** The largest file an import reads: 50 MB, as every import. */
export const PDF_MAX_FILE_BYTES = OFFICE_MAX_FILE_BYTES;
/** The most pages a PDF may have: a tab's page cap. */
export const PDF_MAX_PAGES = MAX_PAGES;
/** Pages are drawn at twice their size on screen, for sharpness. */
export const PDF_RENDER_SCALE = 2;
/** CSS px per PDF point (96 px and 72 pt an inch). */
export const PX_PER_PT = 96 / 72;
/** A page's picture is never drawn larger than the image pipeline keeps on its longest side. */
export const PDF_MAX_EDGE_PX = IMPORT_IMAGE_MAX_EDGE_PX;
/** `%PDF-` must start within this many leading bytes (D77). */
export const PDF_SIGNATURE_WINDOW = 1024;
/** Pictures handed to the pipeline and not yet stored, at most: its own concurrency. */
export const PDF_STORE_CONCURRENCY = IMPORT_IMAGE_CONCURRENCY;
