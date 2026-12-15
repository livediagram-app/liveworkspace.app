// Or just meet (docs/specs/012-collaboration/meetings.md "The Meeting view"): a Meeting's grid as the editor draws it
// (apps/editor/components/meeting/), four tiles each with the person's sprite bust, one talking with the ring, and the
// quiet Go to Space at the top. The motion is the shared card keyframes (app/feature-art/canvas.css), which settle
// under reduced motion.

import { HeadFront } from '@livehuddle/avatar/components/avatar-sprite-head';
import { SKIN_DARK } from '@livehuddle/avatar/components/avatar-sprite-palette';
import type { AvatarConfig } from '@livehuddle/avatar/config';
import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { PANEL, STRONG, SUBTLE } from './space-panel-parts';
import { at } from './card-delay';

type Person = { name: string; colour: string; config: AvatarConfig };
const PEOPLE: readonly Person[] = [
  {
    name: 'Priya',
    colour: '#ec4899',
    config: { gender: 'female', clothing: 'jumper', hair: 'bob', size: 'regular' },
  },
  {
    name: 'Sam',
    colour: '#0ea5e9',
    config: { gender: 'male', clothing: 'hoodie', hair: 'short', size: 'regular' },
  },
  {
    name: 'Alex',
    colour: '#f59e0b',
    config: { gender: 'female', clothing: 'skirt', hair: 'long', size: 'regular' },
  },
  {
    name: 'Jo',
    colour: '#10b981',
    config: { gender: 'male', clothing: 'jumper', hair: 'curly', size: 'regular' },
  },
];

const TILE_W = 64;
const TILE_H = 36;

function Tile({ person, x, y, i }: { person: Person; x: number; y: number; i: number }) {
  const talking = i === 1;
  const bust = 22;
  return (
    <g className="fa-a-pop" style={at(0.15 + i * 0.12)}>
      <rect
        x={x}
        y={y}
        width={TILE_W}
        height={TILE_H}
        rx={4}
        className="fill-slate-200 dark:fill-slate-800"
      />
      {talking ? (
        <rect
          x={x - 1}
          y={y - 1}
          width={TILE_W + 2}
          height={TILE_H + 2}
          rx={5}
          fill="none"
          stroke={person.colour}
          strokeWidth={1.4}
        />
      ) : null}
      <svg
        x={x + TILE_W / 2 - bust / 2}
        y={y + 6}
        width={bust}
        height={bust}
        viewBox="1 0 14 14"
        shapeRendering="crispEdges"
      >
        <rect x={6} y={9} width={4} height={1} fill={SKIN_DARK} />
        <rect x={3} y={10} width={10} height={4} fill={person.colour} />
        <rect x={2} y={11} width={12} height={3} fill={person.colour} />
        <HeadFront
          gender={person.config.gender}
          hair={person.config.hair}
          colour={person.config.hairColour}
        />
      </svg>
      <text x={x + 4} y={y + TILE_H - 3} fontSize={4.6} fontWeight={600} className={STRONG}>
        {person.name}
      </text>
    </g>
  );
}

/** Or just meet: a Meeting's grid, the Space one press away. */
export function MeetingGridArt() {
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect x={76} y={4} width={148} height={90} rx={5} strokeWidth={0.8} className={PANEL} />
        <text x={84} y={14} fontSize={5.4} fontWeight={700} className={STRONG}>
          Meeting
        </text>
        <text x={110} y={14} fontSize={4.8} className={SUBTLE}>
          4 people
        </text>
        <text x={186} y={14} fontSize={4.8} fontWeight={600} className={SUBTLE}>
          Go to Space
        </text>
        {PEOPLE.map((p, i) => (
          <Tile
            key={p.name}
            person={p}
            i={i}
            x={82 + (i % 2) * (TILE_W + 4)}
            y={18 + Math.floor(i / 2) * (TILE_H + 2)}
          />
        ))}
      </svg>
    </Frame>
  );
}
