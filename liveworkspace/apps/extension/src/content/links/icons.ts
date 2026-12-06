// The apps' marks as SVG for the links script (@liveworkspace/brand's plain-string mark), made once per app and look.
import { brandMarkSvg } from '@liveworkspace/brand/svg';
import type { AppName } from '@liveworkspace/sites';
import { builtMarkup, setHtml } from '@liveworkspace/trusted-types';

const made = new Map<string, string>();

export function markSvg(app: AppName, scheme: 'light' | 'dark'): string {
  const key = `${app}:${scheme}`;
  let svg = made.get(key);
  if (!svg) {
    svg = brandMarkSvg({ app, variant: 'compact', scheme, idPrefix: `lw-${app}-` });
    made.set(key, svg);
  }
  return svg;
}

/** An app's mark as an element: the markup is ours (brandMarkSvg), set inside a closed shadow root. */
export function markElement(app: AppName, scheme: 'light' | 'dark', size: number): HTMLElement {
  const box = document.createElement('span');
  box.className = 'mark';
  box.style.width = box.style.height = `${size}px`;
  // brandMarkSvg escapes all it places: a builder's output. A page whose Trusted Types refuse our policy keeps the box
  // empty rather than breaking the link it marks.
  try {
    setHtml(box, builtMarkup(markSvg(app, scheme)));
  } catch {
    // The link keeps working without its mark.
  }
  return box;
}
