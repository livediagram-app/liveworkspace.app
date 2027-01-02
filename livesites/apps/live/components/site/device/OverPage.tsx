// What stands over the page and the device round it: the comments' pins, an item's controls, the section's toolbar,
// the Add Section line (docs/specs/004-interface-design/device-preview.md "What is over what"). Drawn in the layer
// above the body, at the frame's own place in the world, so each is placed in frame px as if it were on the page; its
// presses still reach the page's handlers, as React follows its own tree.
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LABEL_BAND } from './device-hold';

export function OverPage({
  into,
  width,
  children,
}: {
  into: HTMLElement | null;
  width: number;
  children: ReactNode;
}) {
  if (!into) return <>{children}</>;
  return createPortal(
    <div data-over-page="" className="absolute left-0" style={{ top: LABEL_BAND, width }}>
      <div className="pointer-events-auto contents">{children}</div>
    </div>,
    into,
  );
}
