import { Cursor, Label, SelectionBox } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage } from '@liveworkspace/help-site/art/parts';
import { SitePage } from '../site-art';
import { PageLine, StyleCluster } from '../site-chrome';

// Canvas: one page of a site at one breakpoint, its hero selected with a comment pinned to it, and Undo, Redo, Style
// and the zoom at the bottom right, as the editor draws them (livesites/docs/specs/004-interface-design/site-editor.md
// "The canvas").
export function CanvasArt() {
  return (
    <Stage>
      {/* The home page at Desktop, its hero selected. */}
      <PageLine x={30} y={16} page="Home" size={8.5} />
      <SitePage x={30} y={24} w={250} h={152} at="desktop" />
      <SelectionBox x={30} y={41} w={250} h={64} />
      <Cursor x={196} y={92} colour="brand" />

      {/* A comment pinned to the hero, and its first words. */}
      <path
        d="M272 48 a9 9 0 1 1 5.4 8.2 l-5.4 2.8 Z"
        className="fill-amber-400 stroke-white"
        strokeWidth={1.5}
      />
      <Card x={292} y={56} w={96} h={44} r={8}>
        <Label x={300} y={72} size={8} weight={600} tone="strong">
          Shorter hero
        </Label>
        <Label x={300} y={85} size={8} weight={600} tone="strong">
          on a phone?
        </Label>
      </Card>

      {/* Undo and Redo, Style and the zoom. */}
      <g transform="translate(392 190) scale(1.15)">
        <StyleCluster right={0} y={0} />
      </g>
    </Stage>
  );
}
