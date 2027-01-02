// The body a frame is shown in (docs/specs/004-interface-design/device-preview.md "The device round the page"): which
// devices have one, its geometry as it is held, and the room it takes past the screen. Every named device has a body;
// Custom has none. The measures are the shared package's rows (@liveworkspace/design-model's device-body.ts), by the
// same ids as DEVICES. Pure.
import {
  bodyGeometry,
  bodyReach,
  deviceBody,
  stripOf,
  type DeviceBodyGeometry,
} from '@liveworkspace/design-model/device-body';
import { deviceById, frameSize, type FrameDevice } from '../devices';

export type ShownBody = {
  geometry: DeviceBodyGeometry;
  /** What the body takes past each edge of the screen, its stand or base included. */
  reach: { top: number; right: number; bottom: number; left: number };
  /** How much of `reach.bottom` is the body's own edge and a laptop's base, a monitor's stand left out: a stand is narrow
   *  enough to come down between the canvas's corner controls. */
  edge: number;
  /** The screen: the page's width, and the whole of its height. */
  size: { width: number; height: number };
  /** The strip across the screen's top that a page starts below (device-preview.md "The strip under the camera"). */
  strip: number;
  /** How much of the page shows at once: the screen's height less the strip. */
  view: number;
};

const made = new Map<string, ShownBody>();

/** The body round `frame`'s device, one object per device and way up; null for Custom. */
export function shownBody(frame: FrameDevice): ShownBody | null {
  const row = deviceById(frame.device) ? deviceBody(frame.device) : null;
  if (!row) return null;
  const key = `${frame.device}:${frame.landscape && row.turns ? 'turned' : 'upright'}`;
  let body = made.get(key);
  if (!body) {
    const geometry = bodyGeometry(row, frame.landscape);
    const { screen } = geometry;
    const strip = stripOf(geometry);
    body = {
      geometry,
      reach: bodyReach(geometry),
      edge: geometry.height - screen.y - screen.height + (geometry.base?.height ?? 0),
      size: frameSize(frame),
      strip,
      view: screen.height - strip,
    };
    made.set(key, body);
  }
  return body;
}
