import { Stage } from '@liveworkspace/help-site/art/parts';
import {
  Banner,
  Card,
  Face,
  Lines,
  Mark,
  Portrait,
  T,
  type PersonName,
} from '../illustrations/kit';

const OTHERS: [PersonName, string][] = [
  ['Owen', 'Owen Hughes'],
  ['Ella', 'Ella Marsh'],
];

// People: a file for each person. One open at its Timeline, two more beside it.
export function PeopleArt() {
  return (
    <Stage>
      <Card x={16} y={16} w={250} h={190} r={12} lift />
      <Banner x={24} y={24} w={234} h={64} />
      <path d="M44 100 V194" className="stroke-brand-300" strokeWidth={1.4} />
      {(['catchup', 'performance', 'meeting'] as const).map((kind, i) => (
        <g key={kind}>
          <Mark cx={44} cy={112 + i * 34} kind={kind} r={10} />
          <Card x={64} y={98 + i * 34} w={192} h={28}>
            {i === 0 ? <Face cx={80} cy={112} r={8} mood="Good" /> : null}
            <Lines
              x={i === 0 ? 96 : 76}
              y={107 + i * 34}
              widths={i === 0 ? [140, 96] : [130, 90]}
            />
          </Card>
        </g>
      ))}
      {OTHERS.map(([who, name], i) => (
        <Card key={who} x={278} y={24 + i * 92} w={106} h={82} lift>
          <Portrait x={312} y={34 + i * 92} size={38} who={who} />
          <T x={331} y={92 + i * 92} size={9.5} bold anchor="middle">
            {name}
          </T>
        </Card>
      ))}
    </Stage>
  );
}
