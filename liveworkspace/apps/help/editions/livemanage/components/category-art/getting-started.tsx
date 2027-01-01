import { Label } from '@liveworkspace/help-site/art/primitives';
import { Card, Stage } from '@liveworkspace/help-site/art/parts';
import { ActionRow, Btn, Face, GOLD, Lines, OnGold, Portrait, T } from '../illustrations/kit';

function Step({ x, n, title }: { x: number; n: number; title: string }) {
  return (
    <Card x={x} y={40} w={116} h={150} r={10}>
      <circle cx={x + 16} cy={58} r={8} style={{ fill: GOLD }} />
      <OnGold x={x + 16} y={58.4} size={8}>
        {n}
      </OnGold>
      <Label x={x + 30} y={58.5} size={9} weight={700} tone="strong">
        {title}
      </Label>
    </Card>
  );
}

// Getting Started: the first three things to do, as three cards on a path. Add someone, talk, follow it up.
export function GettingStartedArt() {
  return (
    <Stage>
      <path
        d="M134 115 h12 M262 115 h12"
        className="stroke-brand-300"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Step x={18} n={1} title="Add Someone" />
      <Portrait x={56} y={78} size={40} />
      <T x={76} y={134} size={9.5} bold anchor="middle">
        Priya Nair
      </T>
      <Btn x={30} y={150} w={92} h={20} label="Create Person" gold />
      <Step x={146} n={2} title="Log a Catchup" />
      <Face cx={176} cy={94} r={11} mood="Good" />
      <Face cx={204} cy={94} r={11} mood="Okay" />
      <Face cx={232} cy={94} r={11} mood="Great" />
      <Lines x={160} y={116} widths={[88, 80, 54]} />
      <Btn x={158} y={150} w={92} h={20} label="Finish Catchup" gold />
      <Step x={274} n={3} title="Follow It Up" />
      <ActionRow x={286} y={90} w={92} text="Agree dates" done />
      <ActionRow x={286} y={112} w={92} text="Meet design" />
      <ActionRow x={286} y={134} w={92} text="Share the plan" />
      <Lines x={286} y={156} widths={[88, 60]} />
    </Stage>
  );
}
