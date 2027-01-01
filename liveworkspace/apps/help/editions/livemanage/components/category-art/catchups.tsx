import { Stage } from '@liveworkspace/help-site/art/parts';
import { ActionRow, Btn, Card, Face, Lines, MOODS, ReminderRow, T } from '../illustrations/kit';

// Catchups: the five faces, the notes, and what comes out of them, beside what to bring next time.
export function CatchupsArt() {
  return (
    <Stage>
      <Card x={16} y={14} w={238} h={192} r={12} lift>
        <T x={32} y={34} size={11.5} bold>
          How Is Priya Doing?
        </T>
        {MOODS.map((mood, i) => (
          <g key={mood}>
            {mood === 'Good' ? (
              <rect
                x={155}
                y={45}
                width={38}
                height={44}
                rx={8}
                className="fill-brand-100 stroke-brand-700"
                strokeWidth={1.3}
              />
            ) : null}
            <Face cx={48 + i * 42} cy={62} r={12} mood={mood} />
            <T x={48 + i * 42} y={82} size={7.6} bold anchor="middle">
              {mood}
            </T>
          </g>
        ))}
        <Lines x={32} y={102} widths={[204, 190, 120]} />
        <ActionRow x={32} y={142} w={206} text="Agree January dates" due="Due 12 Jan" who="PN" />
        <Btn x={150} y={170} w={90} h={24} label="Finish Catchup" gold size={9} />
      </Card>
      <Card x={266} y={30} w={118} h={74} lift>
        <T x={278} y={46} size={9.5} bold>
          Reminders
        </T>
        <ReminderRow x={278} y={66} text="The design intro" />
        <ReminderRow x={278} y={88} text="Say thank you" />
      </Card>
      <Card x={266} y={114} w={118} h={76} lift>
        <T x={278} y={130} size={9.5} bold>
          Still Open
        </T>
        <ActionRow x={278} y={150} w={96} text="Meet design" />
        <ActionRow x={278} y={172} w={96} text="Share plan" done />
      </Card>
    </Stage>
  );
}
