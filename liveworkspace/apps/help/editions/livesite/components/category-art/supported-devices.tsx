import { SupportedDevicesArt as Scene } from '@liveworkspace/help-site/art/scenes/supported-devices';
import { MiniLandingPage } from '@liveworkspace/help-site/art/work';

// Supported Devices: the shared scene (liveworkspace/docs/specs/017-help/help-centre.md "Category art"), one site's home page on a
// computer, a tablet and a phone, on the canvas's grey.
export function SupportedDevicesArt() {
  return (
    <Scene
      screen={({ x, y, w, h }) => (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={3} className="fill-slate-100" />
          <MiniLandingPage x={x + 4} y={y + 4} w={w - 8} h={h - 8} />
        </g>
      )}
    />
  );
}
