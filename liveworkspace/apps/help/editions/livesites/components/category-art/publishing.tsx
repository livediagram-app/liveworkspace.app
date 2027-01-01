import { Label } from '@liveworkspace/help-site/art/primitives';
import { Card, Chip, Stage, TickDisc, Window } from '@liveworkspace/help-site/art/parts';
import { AddressBar, SitePage } from '../site-art';

// The publish's steps as the Publish panel ticks them (livesites/docs/specs/040-publishing/publishing.md "The Publish
// panel").
const STEPS = ['7 pages built', 'Every link checked', 'Going live'];

// Publishing: the Publish panel's progress, all three steps ticked, and the site live at its free address in a
// browser beside it.
export function PublishingArt() {
  return (
    <Stage>
      <Card x={20} y={40} w={150} h={140}>
        <Label x={34} y={60} size={10} weight={700} tone="strong">
          Publish
        </Label>
        <rect x={34} y={72} width={122} height={5} rx={2.5} className="fill-brand-500" />
        {STEPS.map((step, i) => (
          <g key={step}>
            <TickDisc cx={42} cy={96 + i * 22} r={7} />
            <Label x={56} y={96.5 + i * 22} size={9} tone="body">
              {step}
            </Label>
          </g>
        ))}
        <Chip x={34} y={152} label="Live" tone="emerald" h={16} size={8.5} />
      </Card>
      <path
        d="M170 110 H196"
        className="stroke-brand-500"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <Window x={196} y={40} w={186} h={140}>
        <AddressBar x={204} y={66} w={170} address="livesites.app/live/harbourandhearth" />
        <SitePage x={206} y={88} w={166} h={84} at="desktop" />
      </Window>
    </Stage>
  );
}
