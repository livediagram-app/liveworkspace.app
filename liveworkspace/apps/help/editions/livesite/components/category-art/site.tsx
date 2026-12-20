import { Cursor, Label } from '@liveworkspace/help-site/art/primitives';
import { Stage } from '@liveworkspace/help-site/art/parts';
import { FrameLabel, SitePage } from '../site-art';

// Your Site: one page of a site at its three breakpoints, the hero selected in the Phone frame being edited and
// ghosted in the other two, as the canvas shows one selection in all three frames
// (livesite/docs/specs/004-interface-design/site-editor.md "The canvas").
export function SiteArt() {
  return (
    <Stage>
      <FrameLabel x={22} y={40} route="/" at="desktop" />
      <SitePage x={22} y={48} w={180} h={130} at="desktop" pick="hero" ghost title="Harbour" />
      <FrameLabel x={214} y={40} at="tablet" />
      <SitePage x={214} y={48} w={104} h={130} at="tablet" pick="hero" ghost />
      <FrameLabel x={330} y={40} at="phone" active />
      <SitePage x={330} y={48} w={52} h={130} at="phone" pick="hero" />
      <Cursor x={360} y={92} colour="brand" />
      <Label x={200} y={200} anchor="middle" size={8.5} weight={600} tone="muted">
        One page, three breakpoints
      </Label>
    </Stage>
  );
}
