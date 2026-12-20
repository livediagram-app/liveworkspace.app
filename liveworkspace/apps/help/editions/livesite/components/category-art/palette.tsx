import { Cursor, Label } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage } from '@liveworkspace/help-site/art/parts';
import { FrameLabel, SitePage } from '../site-art';

// The strip on a site's wireframe page: Components and Elements first, in a band of their own, then the general
// categories (livesite/docs/specs/010-palette/palette-top-level-categories.md, "Screen"). Each name's centre along
// the strip.
const CATEGORIES = [
  { name: 'Components', x: 120 },
  { name: 'Elements', x: 180 },
  { name: 'Shapes', x: 232 },
  { name: 'Write', x: 274 },
  { name: 'Media', x: 314 },
];

// Four of Elements' tiles: the parts a page is wireframed from.
const TILES = ['Button', 'Field', 'Card', 'Picture'];

// A tile's small drawing, about its centre.
function TileGlyph({ name, cx, cy }: { name: string; cx: number; cy: number }) {
  switch (name) {
    case 'Button':
      return (
        <rect x={cx - 12} y={cy - 4.5} width={24} height={9} rx={4.5} className="fill-brand-500" />
      );
    case 'Field':
      return (
        <rect
          x={cx - 13}
          y={cy - 5}
          width={26}
          height={10}
          rx={2}
          className="fill-white stroke-slate-400"
          strokeWidth={1}
        />
      );
    case 'Card':
      return (
        <g>
          <rect
            x={cx - 10}
            y={cy - 8}
            width={20}
            height={16}
            rx={2}
            className="fill-white stroke-slate-400"
            strokeWidth={1}
          />
          <rect x={cx - 8} y={cy - 6} width={16} height={6} rx={1} className="fill-slate-200" />
        </g>
      );
    default:
      return (
        <g>
          <rect x={cx - 11} y={cy - 8} width={22} height={16} rx={2} className="fill-brand-100" />
          <path d={`M${cx - 11} ${cy + 8} l8 -8 5 5 4 -3 6 6 Z`} className="fill-brand-300" />
        </g>
      );
  }
}

// Palette: the strip as it is on a site's page, with Elements open, and a Button being dropped into the hero of the
// home page.
export function PaletteArt() {
  return (
    <Stage>
      <Card x={52} y={14} w={290} h={30} r={10}>
        {/* The tool picker, holding Select. */}
        <path
          d="M64 22 v13 l3.4 -3.1 2.2 4.6 2.2 -1 -2.1 -4.4 4.4 -0.3 Z"
          className="fill-slate-500"
        />
        <line x1={84} y1={21} x2={84} y2={37} className="stroke-slate-200" strokeWidth={1.2} />
        {CATEGORIES.map((c) => {
          const on = c.name === 'Elements';
          return (
            <Label
              key={c.name}
              x={c.x}
              y={29.5}
              anchor="middle"
              size={9.5}
              weight={on ? 700 : 500}
              tone={on ? 'accent' : 'body'}
            >
              {c.name}
            </Label>
          );
        })}
        <rect x={160} y={38} width={40} height={2.5} rx={1.2} className="fill-brand-500" />
      </Card>

      {/* The Elements panel. */}
      <Card x={52} y={52} w={124} h={110} r={10}>
        <Label x={64} y={64} size={9} weight={700} tone="muted">
          ELEMENTS
        </Label>
        {TILES.map((t, i) => {
          const tx = 60 + (i % 2) * 56;
          const ty = 72 + Math.floor(i / 2) * 44;
          const on = t === 'Button';
          return (
            <g key={t}>
              <rect
                x={tx}
                y={ty}
                width={52}
                height={40}
                rx={7}
                className={on ? 'fill-brand-50 stroke-brand-400' : 'fill-slate-50 stroke-slate-200'}
                strokeWidth={on ? 1.6 : 1}
              />
              <TileGlyph name={t} cx={tx + 26} cy={ty + 16} />
              <Label
                x={tx + 26}
                y={ty + 33}
                anchor="middle"
                size={7.5}
                weight={on ? 700 : 500}
                tone={on ? 'accent' : 'body'}
              >
                {t}
              </Label>
            </g>
          );
        })}
      </Card>

      {/* The home page, the new button arriving in its hero. */}
      <FrameLabel x={196} y={60} route="/" at="desktop" active />
      <SitePage x={196} y={68} w={186} h={140} at="desktop" />
      <rect
        x={260}
        y={120}
        width={44}
        height={14}
        rx={7}
        className="fill-brand-500/20 stroke-brand-500"
        strokeWidth={1.2}
        strokeDasharray="3 2"
      />
      <Cursor x={290} y={128} colour="brand" />
    </Stage>
  );
}
