// The shared wireframe page, and the box and outline the editor lays out and clips by. Every other kind of page answers
// its own rect here, so a caller asks once whatever the kind.
import { pageMargin } from './page-layout';
import { deviceSafeArea } from './wireframe-device';
import type { LaidOutPage, Page, PageRect } from './page';
import {
  DEFAULT_WIREFRAME_DEVICE,
  WIREFRAME_DEVICES,
  type WireframeDeviceClass,
  roundedRectPath,
} from '@liveworkspace/design-model/wireframe-device';
import { wireframeScreenPath } from '@liveworkspace/design-model/wireframe-device-svg';
import {
  pageDeviceGeometry,
  pageShowsSystemBars,
} from '@liveworkspace/design-model/wireframe-page';

export * from '@liveworkspace/design-model/wireframe-page';

type WireframeLike = Pick<Page, 'kind' | 'device' | 'orientation'>;

/** The device class of a wireframe page, else null. */
export function pageDeviceClass(page: WireframeLike): WireframeDeviceClass | null {
  return page.kind === 'wireframe'
    ? WIREFRAME_DEVICES[page.device ?? DEFAULT_WIREFRAME_DEVICE].deviceClass
    : null;
}

/** The box a layout fills and snapping offers as the margin, in canvas px: a wireframe page's safe
 *  area, any other page's sheet less its margin. */
export function pageContentBox(
  page: Pick<LaidOutPage, 'rect' | 'orientation' | 'size' | 'fit'> &
    Partial<Pick<Page, 'kind' | 'device' | 'systemBars'>>,
): PageRect {
  const g = page.kind === 'wireframe' ? pageDeviceGeometry(page) : null;
  if (g) {
    const safe = deviceSafeArea(g, pageShowsSystemBars(page));
    return { ...safe, x: page.rect.x + safe.x, y: page.rect.y + safe.y };
  }
  const m = pageMargin(page);
  const { x, y, width, height } = page.rect;
  return { x: x + m, y: y + m, width: width - 2 * m, height: height - 2 * m };
}

/** The page's visible outline as SVG path data in canvas px: what its content is cut off at (a
 *  wireframe page's rounded screen, any other page's sheet). */
export function pageClipPathData(page: LaidOutPage): string {
  const g = pageDeviceGeometry(page);
  if (g) return wireframeScreenPath(g, page.rect.x, page.rect.y);
  return roundedRectPath(page.rect, [0, 0, 0, 0]);
}
