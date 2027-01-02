// How big a file from the Explorer lands on a design (liveworkspace/docs/specs/004-index/linked-files.md "The size it lands
// at"): in step with the page it lands on, as a desktop wireframe is read from further off than a logo.
import {
  linkedFilePageScale,
  linkedFileSize,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import { layOutPages, pageAt, pagesOf, type Tab } from '@livedesign/design';

export function linkedFileSizeOn(
  tab: Tab,
  file: LinkedFile,
  at: { x: number; y: number },
): { width: number; height: number } {
  const page = tab.pages ? pageAt(layOutPages(pagesOf(tab)), at) : undefined;
  return page ? linkedFileSize(file, linkedFilePageScale(page.rect.width)) : linkedFileSize(file);
}
