import { Label } from '@liveworkspace/help-site/art/primitives';
import { Stage } from '@liveworkspace/help-site/art/parts';
import { FrameLabel, SitePage } from '../site-art';

// Pages: a site's pages are wireframe pages, one row each on the canvas, each row its route's page at Desktop, Tablet
// and Phone side by side (livesite/docs/specs/004-interface-design/site-editor.md "The canvas"). Two rows, the home
// page and /menu, the Desktop frame of the first being edited.
export function PagesArt() {
  return (
    <Stage>
      {[
        { y: 26, route: '/', active: true },
        { y: 122, route: '/menu', active: false },
      ].map((row) => (
        <g key={row.route}>
          <FrameLabel x={36} y={row.y} route={row.route} at="desktop" active={row.active} />
          <SitePage x={36} y={row.y + 8} w={150} h={80} at="desktop" />
          <FrameLabel x={198} y={row.y} at="tablet" />
          <SitePage x={198} y={row.y + 8} w={98} h={80} at="tablet" />
          <FrameLabel x={308} y={row.y} at="phone" />
          <SitePage x={308} y={row.y + 8} w={52} h={80} at="phone" />
        </g>
      ))}
      <Label x={200} y={214} anchor="middle" size={8.5} weight={600} tone="muted">
        One row per page
      </Label>
    </Stage>
  );
}
