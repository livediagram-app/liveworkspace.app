import { lucideShare2 } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import {
  Action,
  GOLD,
  INK,
  Label,
  LINE,
  Panel,
  Pill,
  Primary,
  Quiet,
  Scene,
  SOFT,
  Theme,
} from '@livepeople/ui/scene/kit';
import { Face, MOOD_NAME, MOODS, MOOD_TINT, type Mood } from '@livepeople/ui/scene/mood';

const ShareIcon = lucideGlyph(lucideShare2, 11);

export function MoodPicker({ picked }: { picked: Mood }) {
  return (
    <div className="flex gap-1.5">
      {MOODS.map((mood) => (
        <span
          key={mood}
          className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium ${mood === picked ? `${MOOD_TINT[mood]} ring-2 ring-current` : SOFT}`}
        >
          <Face mood={mood} size={26} />
          {MOOD_NAME[mood]}
        </span>
      ))}
    </div>
  );
}

function Note({ heading, body, shared }: { heading: string; body: string; shared?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${LINE}`}>
      <div className="flex min-h-6 items-center justify-between gap-2">
        <p className={`text-[13px] font-semibold ${INK}`}>{heading}</p>
        {shared ? (
          <Pill tone={GOLD}>
            <ShareIcon />
            <span className="text-optical-line">Marked to Share</span>
          </Pill>
        ) : null}
      </div>
      <p className={`mt-1 text-[13px] leading-relaxed ${SOFT}`}>{body}</p>
    </div>
  );
}

export function CatchupScene() {
  return (
    <Scene label="Writing up a catchup: how it felt from Rough to Great, notes in headed sections with one marked to share, and an action with a due date">
      <Panel
        title="Catchup, Thursday 17 December"
        aside={<span className={`text-xs ${SOFT}`}>40 minutes</span>}
      >
        <div className="space-y-4 p-5">
          <MoodPicker picked="good" />
          <Note
            heading="How the migration is going"
            body="Settled into leading it, and enjoying it. Wants a second reviewer for the last two markets."
          />
          <Note
            heading="What we agreed to try"
            body="An hour with the design team every fortnight, starting in January."
            shared
          />
          <div className="flex flex-wrap gap-1.5">
            <Theme>Staff Path</Theme>
            <Theme>Migration</Theme>
          </div>
          <div className={`space-y-2.5 border-t pt-4 ${LINE}`}>
            <Label>Actions</Label>
            <Action who="TM" due="Due 8 Jan">
              Introduce Priya to the design leads
            </Action>
          </div>
        </div>
        <div className={`flex justify-end gap-2 border-t px-5 py-3 ${LINE}`}>
          <Quiet>Save Draft</Quiet>
          <Primary>Finish Catchup</Primary>
        </div>
      </Panel>
    </Scene>
  );
}
