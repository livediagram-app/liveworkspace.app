import { useId } from 'react';
import { Callout, Stage, Window } from '@liveworkspace/help-site/art/parts';
import { SitePage } from '../site-art';
import {
  CLUSTER_W,
  CORNER_W,
  CornerCard,
  PageLine,
  PagesSidebar,
  SIDEBAR_W,
  SiteToolbar,
  StyleCluster,
  TOOLBAR_W,
} from '../site-chrome';

// The editor drawn into the window's body: 470 wide at this scale fills the 372 inside the frame.
const K = 372 / 470;
const EW = 470;
const EH = Math.round(178 / K);
const OX = 14;
const OY = 32;
const at = (x: number, y: number) => [OX + x * K, OY + y * K] as const;

// The frame: one page at Desktop between the Pages sidebar and the right panel's lane, the toolbar centred over it.
const FRAME_X = SIDEBAR_W + 14;
const FRAME_W = 230;
const TOOLBAR_X = FRAME_X + FRAME_W / 2 - TOOLBAR_W / 2;
const CLUSTER_Y = EH - 6 - 20;

// User Interface: the site editor laid out (Panel Layout), with numbered callouts on its parts: 1 the Pages sidebar
// headed by the mark, the site's name and the menu, 2 the site toolbar with the device selector at its left and the
// section galleries, 3 Share and Sign In at the top right, and 4 Undo and Redo, Style and the zoom at the bottom right,
// round the one page shown on Desktop.
export function UserInterfaceArt() {
  const clip = `ui-art-${useId().replace(/:/g, '')}`;
  const [c1x, c1y] = at(SIDEBAR_W + 2, 160);
  const [c2x, c2y] = at(TOOLBAR_X - 5, 6);
  const [c3x, c3y] = at(EW - 6 - CORNER_W - 5, 6);
  const [c4x, c4y] = at(EW - 6 - CLUSTER_W - 5, CLUSTER_Y - 5);
  return (
    <Stage>
      <defs>
        <clipPath id={clip}>
          <rect x={14} y={32} width={372} height={178} />
        </clipPath>
      </defs>
      <Window x={14} y={10} w={372} h={200} title="Harbour & Hearth · livesites">
        <g clipPath={`url(#${clip})`}>
          <g transform={`translate(${OX} ${OY}) scale(${K})`}>
            <rect width={EW} height={EH} className="fill-slate-50" />
            <PageLine x={FRAME_X} y={40} page="Home" />
            <SitePage x={FRAME_X} y={47} w={FRAME_W} h={230} at="desktop" />
            <PagesSidebar h={EH} />
            <SiteToolbar x={TOOLBAR_X} y={6} />
            <CornerCard right={EW - 6} y={6} />
            <StyleCluster right={EW - 6} y={CLUSTER_Y} />
          </g>
        </g>
      </Window>
      <Callout cx={c1x} cy={c1y} n={1} />
      <Callout cx={c2x} cy={c2y} n={2} />
      <Callout cx={c3x} cy={c3y} n={3} />
      <Callout cx={c4x} cy={c4y} n={4} />
    </Stage>
  );
}
