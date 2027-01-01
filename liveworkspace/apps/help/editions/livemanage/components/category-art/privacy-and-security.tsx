import { Stage } from '@liveworkspace/help-site/art/parts';
import { Card, Lines, Pill, Portrait, T } from '../illustrations/kit';

const WAYS = [
  ['Search', 'Name only'],
  ['Link', 'Sign-in asked'],
  ['Ask and AI', 'Nothing'],
  ['Community', 'Never'],
] as const;

// Privacy and Security: a closed file, and how little each way out of it carries.
export function PrivacyAndSecurityArt() {
  return (
    <Stage>
      <Card x={28} y={38} w={140} h={144} r={12} lift>
        <Portrait x={73} y={54} size={50} />
        <T x={98} y={120} size={12} bold anchor="middle">
          Priya Nair
        </T>
        <Pill x={67} y={137} label="PRIVATE" tone="green" size={8} w={62} h={16} />
        <Lines x={53} y={158} widths={[90, 66]} />
      </Card>
      {WAYS.map(([way, carries], i) => (
        <Card key={way} x={190} y={38 + i * 37} w={192} h={32} lift>
          <T x={204} y={54.5 + i * 37} size={10} bold>
            {way}
          </T>
          <Pill
            x={296}
            y={54 + i * 37}
            label={carries}
            tone={i < 2 ? 'gold' : 'slate'}
            size={8}
            w={76}
            h={16}
          />
        </Card>
      ))}
    </Stage>
  );
}
