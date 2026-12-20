import { Cursor, Label, SelectionBox } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage } from '@liveworkspace/help-site/art/parts';
import { FrameLabel, SitePage } from '../site-art';
import { MiniWireframe } from '@liveworkspace/help-site/art/work';

// Canvas: a site's page on the canvas, its Desktop frame with the hero selected, the same page at Phone beside it, a
// sticky note, and the undo and zoom controls in their corners.
export function CanvasArt() {
  return (
    <Stage>
      {/* The home page at Desktop, its hero selected. */}
      <FrameLabel x={20} y={24} route="/" at="desktop" active />
      <SitePage x={20} y={32} w={170} h={140} at="desktop" />
      <SelectionBox x={20} y={47} w={170} h={64} />
      <Cursor x={150} y={96} colour="brand" />

      {/* The same page at Phone. */}
      <FrameLabel x={206} y={24} at="phone" />
      <rect x={206} y={32} width={84} height={160} rx={14} className="fill-slate-800" />
      <MiniWireframe x={210} y={36} w={76} h={152} />

      {/* A sticky note beside the screens. */}
      <rect
        x={306}
        y={44}
        width={74}
        height={56}
        rx={3}
        className="fill-amber-100 stroke-amber-300"
        strokeWidth={1}
      />
      <Label x={314} y={60} size={8.5} weight={600} className="fill-amber-800 dark:fill-amber-200">
        Shorter hero
      </Label>
      <Label x={314} y={73} size={8.5} weight={600} className="fill-amber-800 dark:fill-amber-200">
        on a phone?
      </Label>

      {/* Undo and zoom. */}
      <Card x={14} y={184} w={56} h={24} r={8}>
        <path
          d="M30 192 l-4 4 4 4 M26 196 h8 a4 4 0 0 1 0 8 h-2"
          className="fill-none stroke-slate-500"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M54 192 l4 4 -4 4 M58 196 h-8 a4 4 0 0 0 0 8 h2"
          className="fill-none stroke-slate-400"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Card>
      <Card x={298} y={184} w={88} h={24} r={8}>
        <Label x={312} y={196.5} anchor="middle" size={13} weight={600} tone="body">
          −
        </Label>
        <Label x={342} y={196.5} anchor="middle" size={10} weight={700} tone="strong">
          100%
        </Label>
        <Label x={372} y={196.5} anchor="middle" size={13} weight={600} tone="body">
          +
        </Label>
      </Card>
    </Stage>
  );
}
