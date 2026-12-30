import { Cursor, Label } from '@liveworkspace/help-site/art/primitives';
import { Stage } from '@liveworkspace/help-site/art/parts';
import { SitePage } from '../site-art';
import { HARBOUR_PAGES, PageLine, PagesSidebar, SiteToolbar } from '../site-chrome';

// Your Site: the site's map in the Pages sidebar and the page picked in it, at Desktop, with the toolbar's
// Desktop, Tablet and Phone switch over it: one page, one breakpoint at a time
// (livesites/docs/specs/004-interface-design/site-editor.md "The canvas").
export function SiteArt() {
  const k = 1.2;
  return (
    <Stage>
      <g transform={`translate(14 8) scale(${k})`}>
        <PagesSidebar h={178 / k} pages={HARBOUR_PAGES} current={0} foot={false} />
      </g>
      <SiteToolbar x={152} y={14} at="desktop" />
      <PageLine x={156} y={52} page="Home" size={8.5} />
      <SitePage x={156} y={60} w={226} h={134} at="desktop" pick="hero" />
      <Cursor x={330} y={104} colour="brand" />
      <Label x={269} y={208} anchor="middle" size={8.5} weight={600} tone="muted">
        One page, one breakpoint at a time
      </Label>
    </Stage>
  );
}
