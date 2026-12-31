import { Label } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage, Window } from '@liveworkspace/help-site/art/parts';
import { Lines, Portrait, type PersonName } from '../illustrations/kit';

const PLACES = ['Home', 'My Work', 'Recent', 'Shared With You', 'Team Spaces'] as const;
const PEOPLE: [PersonName, string][] = [
  ['Priya', 'Priya Nair'],
  ['Owen', 'Owen Hughes'],
  ['Ella', 'Ella Marsh'],
  ['Owen', 'Tomas Silva'],
  ['Ella', 'Hana Mori'],
  ['Priya', 'Nadia Karim'],
];

// Explorer: the one library every liveworkspace app shares, here holding people. My Work open, a card for each.
export function ExplorerArt() {
  return (
    <Stage>
      <Window x={14} y={12} w={372} h={196} title="Explorer · livepeople">
        <rect x={14} y={34} width={92} height={174} className="fill-slate-50" />
        {PLACES.map((place, i) => (
          <g key={place}>
            {i === 1 ? (
              <rect
                x={20}
                y={44 + i * 18}
                width={80}
                height={15}
                rx={4}
                className="fill-brand-100"
              />
            ) : null}
            <Label
              x={28}
              y={52 + i * 18}
              size={7.5}
              weight={i === 1 ? 700 : 500}
              tone={i === 1 ? 'strong' : 'body'}
            >
              {place}
            </Label>
          </g>
        ))}
        {PEOPLE.map(([who, name], i) => {
          const x = 118 + (i % 3) * 88;
          const y = 46 + Math.floor(i / 3) * 78;
          return (
            <Card key={name} x={x} y={y} w={80} h={68} r={8}>
              <rect x={x + 6} y={y + 6} width={68} height={34} rx={5} className="fill-brand-50" />
              <Portrait x={x + 27} y={y + 10} size={26} who={who} />
              <Label x={x + 8} y={y + 51} size={7.5} weight={700} tone="strong">
                {name}
              </Label>
              <Lines x={x + 8} y={y + 59} widths={[40]} />
            </Card>
          );
        })}
      </Window>
    </Stage>
  );
}
