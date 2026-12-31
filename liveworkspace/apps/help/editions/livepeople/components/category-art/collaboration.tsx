import { Stage } from '@liveworkspace/help-site/art/parts';
import { Card, Lines, Pill, Portrait, T, Who } from '../illustrations/kit';

// Collaboration: a file that starts private, and the people it is shared with, each with a role.
export function CollaborationArt() {
  return (
    <Stage>
      <Card x={24} y={34} w={146} h={152} r={12} lift>
        <Portrait x={72} y={52} size={50} />
        <T x={97} y={120} size={12} bold anchor="middle">
          Priya Nair
        </T>
        <Pill x={66} y={138} label="PRIVATE" tone="green" size={8} w={62} h={16} />
        <Lines x={52} y={158} widths={[90, 66]} />
      </Card>
      <path
        d="M174 110 C200 110 196 58 222 58 M174 110 H222 M174 110 C200 110 196 162 222 162"
        className="fill-none stroke-brand-500"
        strokeWidth={1.6}
        strokeDasharray="4 3"
      />
      {(
        [
          ['TM', 'Thomas', 'Owner'],
          ['OH', 'Owen', 'Editor'],
          ['EM', 'Ella', 'Viewer'],
        ] as const
      ).map(([initials, name, role], i) => (
        <Card key={name} x={224} y={37 + i * 52} w={154} h={42} lift>
          <Who cx={244} cy={58 + i * 52} initials={initials} r={11} />
          <T x={262} y={58.5 + i * 52} size={10.5} bold>
            {name}
          </T>
          <Pill
            x={324}
            y={58 + i * 52}
            label={role}
            tone={i ? 'slate' : 'gold'}
            size={8}
            w={46}
            h={16}
          />
        </Card>
      ))}
    </Stage>
  );
}
