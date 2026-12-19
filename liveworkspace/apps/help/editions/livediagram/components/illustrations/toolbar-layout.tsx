// Scenes for the Toolbar Layout article (docs/specs/007-editor/toolbar-layout.md): the editor's top row with the
// palette strip as the category bar, its fixed corners, and a category's flyout opening under it. The chrome is the
// kit's (./editor-chrome), the flyout ./palette-flyout's.

import { Label, Scene } from '@liveworkspace/help-site/art/primitives';
import {
  BottomBar,
  CLUSTER_W,
  CornerCluster,
  CORNER_W,
  LOGO_W,
  MENU_W,
  stripSlot,
  TopRow,
  topRowStripX,
} from './editor-chrome';
import { Flyout, FlyoutRail, FlyoutTile } from './palette-flyout';

/** A Shapes tile's outline, about 18 units across, centred on the origin. */
export function ShapeOutline({
  kind,
}: {
  kind: 'square' | 'circle' | 'diamond' | 'triangle' | 'hexagon';
}) {
  const s = {
    className: 'fill-brand-50 stroke-brand-500',
    strokeWidth: 1.1,
    strokeLinejoin: 'round',
  } as const;
  switch (kind) {
    case 'square':
      return <rect x={-7.5} y={-7.5} width={15} height={15} rx={1.5} {...s} />;
    case 'circle':
      return <circle r={8} {...s} />;
    case 'diamond':
      return <path d="M0 -8.5 L8.5 0 L0 8.5 L-8.5 0 Z" {...s} />;
    case 'triangle':
      return <path d="M0 -7.5 L8.5 7 H-8.5 Z" {...s} />;
    case 'hexagon':
      return <path d="M-4.5 -7.5 H4.5 L9 0 L4.5 7.5 H-4.5 L-9 0 Z" {...s} />;
  }
}

const W = 540;

/** The editor's fixed frame, named: the logo and the menu with the mode switch top-left, the strip (the selection mode,
 *  the categories, Library and Search), Share and Sign In top-right, then the corner cluster and the bottom bar. */
export function ToolbarLayoutOverview() {
  const sx = topRowStripX(W);
  const leader = { className: 'stroke-slate-300', strokeWidth: 0.75 } as const;
  const name = (x: number, text: string, accent = false, y = 54) => (
    <g>
      <line x1={x} y1={38} x2={x} y2={y - 7} {...leader} />
      <Label
        x={x}
        y={y}
        size={9.5}
        anchor="middle"
        weight={accent ? 650 : 500}
        tone={accent ? 'accent' : 'muted'}
      >
        {text}
      </Label>
    </g>
  );
  const H = 200;
  return (
    <Scene w={W} h={H}>
      <TopRow w={W} />
      {name(8 + LOGO_W / 2, 'Logo')}
      {name(8 + LOGO_W + 6 + MENU_W / 2 + 10, 'Menu, mode switch')}
      {name(sx + 17, 'Selection mode', false, 72)}
      {name(stripSlot(sx, 'concepts'), 'Categories', true)}
      {name(stripSlot(sx, 'library') + 12, 'Library, Search', false, 72)}
      {name(W - 8 - CORNER_W / 2, 'Share, Sign In')}
      <CornerCluster x={W - 8 - CLUSTER_W} y={H - 26 - 8 - 24} />
      <Label x={W - 8 - CLUSTER_W - 8} y={H - 46} size={9.5} anchor="end" tone="muted">
        Undo, tidy, layers, theme, zoom
      </Label>
      <BottomBar y={H - 26} w={W} />
      <line x1={30} y1={H - 39} x2={30} y2={H - 22} {...leader} />
      <Label x={14} y={H - 46} size={9.5} tone="muted">
        Tabs along the bottom
      </Label>
    </Scene>
  );
}

/** A tile's connector glyph, about 16 units across, centred on the origin: the Arrow (a pointer at its end) or the
 *  Line (none), as the editor's tiles draw them. */
function ConnectorGlyph({ head }: { head: boolean }) {
  const s = {
    className: 'fill-none stroke-brand-500',
    strokeWidth: 1.3,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return head ? (
    <g {...s}>
      <path d="M-8 0 H7.5" />
      <path d="M3.5 -4 L7.5 0 L3.5 4" />
    </g>
  ) : (
    <path d="M-6.5 6.5 L6.5 -6.5" {...s} />
  );
}

/** A category open: resting on Shapes hangs its gallery under it: the search across the top, its sides down the
 *  rail with their counts, and the Basic shapes beside them, five to a row, ending with the Arrow and the Line (Work
 *  Tracker 1977). */
export function ToolbarCategoryFlyout() {
  const cx = stripSlot(topRowStripX(W), 'shapes');
  const fw = 272;
  const fx = Math.round(cx - fw / 2);
  const basics = [
    ['square', 'Square'],
    ['circle', 'Circle'],
    ['diamond', 'Diamond'],
    ['triangle', 'Triangle'],
    ['hexagon', 'Hexagon'],
  ] as const;
  const connectors = [
    ['Arrow', true],
    ['Line', false],
  ] as const;
  const fy = 40;
  const railW = 76;
  const tileX = (i: number) => fx + 10 + railW + 6 + (i % 5) * 34;
  const tileY = (i: number) => fy + 68 + Math.floor(i / 5) * 46;
  return (
    <Scene w={W} h={262}>
      <TopRow w={W} open="shapes" />
      <Flyout
        x={fx}
        y={fy}
        w={fw}
        h={214}
        item="shapes"
        blurb="Basics, arrows, flowchart, BPMN and more."
      >
        <FlyoutRail
          x={fx + 10}
          y={fy + 42}
          w={fw - 20}
          railW={railW}
          sides={[
            { name: 'Basic', count: 7 },
            { name: 'Flowchart', count: 9 },
            { name: 'BPMN', count: 14 },
            { name: 'UML', count: 16 },
            { name: 'Entities', count: 7 },
            { name: 'Architecture', count: 14 },
            { name: 'Wireframe', count: 7 },
            { name: 'Other', count: 3 },
          ]}
        />
        {basics.map(([kind, label], i) => (
          <FlyoutTile key={kind} x={tileX(i)} y={tileY(i)} w={30} name={label} hover={i === 2}>
            <ShapeOutline kind={kind} />
          </FlyoutTile>
        ))}
        {connectors.map(([label, head], j) => (
          <FlyoutTile
            key={label}
            x={tileX(basics.length + j)}
            y={tileY(basics.length + j)}
            w={30}
            name={label}
          >
            <ConnectorGlyph head={head} />
          </FlyoutTile>
        ))}
      </Flyout>
    </Scene>
  );
}

/** The editor's top row on its own, each part named under it: the logo, the menu and the mode switch, the palette strip,
 *  then Share and Sign In (or, with `initial`, Share and the account). */
export function TopRowParts({ initial }: { initial?: string }) {
  const sx = topRowStripX(W);
  const leader = { className: 'stroke-slate-300', strokeWidth: 0.75 } as const;
  const name = (x: number, text: string) => (
    <g key={text}>
      <line x1={x} y1={38} x2={x} y2={47} {...leader} />
      <Label x={x} y={54} size={9.5} anchor="middle" weight={500} tone="muted">
        {text}
      </Label>
    </g>
  );
  return (
    <Scene w={W} h={70}>
      <TopRow w={W} initial={initial} />
      {name(8 + LOGO_W / 2, 'Logo')}
      {name(8 + LOGO_W + 6 + 14, 'Menu')}
      {name(8 + LOGO_W + 6 + 60, 'Mode switch')}
      {name(sx + 129, 'Palette')}
      {name(W - 8 - CORNER_W / 2, initial ? 'Share, account' : 'Share, Sign In')}
    </Scene>
  );
}
