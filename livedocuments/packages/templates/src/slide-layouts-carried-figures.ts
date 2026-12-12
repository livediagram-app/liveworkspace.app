// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builders for its Big Number, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';

function bigNumber(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const body = 'Show the one figure that matters, then say here what it means and why it moved.';
  if (k.wide) {
    return [
      k.title(0, H * 0.18, W * 0.5, H * 0.42, '73%'),
      k.text(0, H * 0.64, W * 0.45, u * 10, 'of teams now ship every week', {
        textSize: 'lg',
        textBold: true,
      }),
      k.text(W * 0.55, H * 0.22, W * 0.45, H * 0.42, body, { textSize: 'lg' }),
      k.shape('progress-bar', W * 0.55, H * 0.7, W * 0.45, u * 5, { progress: 73 }),
      source(k),
    ];
  }
  return [
    k.title(0, H * 0.14, W, H * 0.26, '73%'),
    k.text(0, H * 0.43, W, u * 10, 'of teams now ship every week', {
      textSize: 'lg',
      textBold: true,
    }),
    k.text(0, H * 0.53, W * 0.85, H * 0.18, body, { textSize: 'lg' }),
    k.shape('progress-bar', 0, H * 0.78, W, u * 5, { progress: 73 }),
    source(k),
  ];
}

// The line an infographic owes its numbers: where they came from, at the foot of the page.
function source(k: Kit, label = 'Source: say where these numbers come from, and when.'): Element {
  return k.text(0, k.box.height - k.u * 6, k.box.width, k.u * 6, label);
}

export const slideBigNumber = (b: LayoutBox): Element[] => bigNumber(kit(b));
