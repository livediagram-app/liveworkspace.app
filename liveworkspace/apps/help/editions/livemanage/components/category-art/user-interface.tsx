import { Stage } from '@liveworkspace/help-site/art/parts';
import { GOLD, OnGold } from '../illustrations/kit';
import { PersonScreen, SCREEN_H } from './screen';

const OX = 12;
const OY = 8;

function Dot({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle
        cx={OX + x}
        cy={OY + y}
        r={9}
        style={{ fill: GOLD }}
        className="stroke-white"
        strokeWidth={2}
      />
      <OnGold x={OX + x} y={OY + y + 0.4} size={10}>
        {n}
      </OnGold>
    </g>
  );
}

// User Interface: a person's file with its parts numbered: 1 the header, 2 the banner, 3 the records, 4 the views.
export function UserInterfaceArt() {
  return (
    <Stage>
      <g transform={`translate(${OX} ${OY})`}>
        <PersonScreen />
      </g>
      <Dot x={92} y={11} n={1} />
      <Dot x={352} y={44} n={2} />
      <Dot x={248} y={112} n={3} />
      <Dot x={226} y={SCREEN_H - 10} n={4} />
    </Stage>
  );
}
