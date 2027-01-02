import { lucideCircleCheck, lucideSparkles } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import { GOLD_FILL, INK, LINE, Panel, Scene, SOFT, Theme } from '@livemanage/ui/scene/kit';
import { CatchupCard } from '@livemanage/ui/scene/timeline';

const DoneIcon = lucideGlyph(lucideCircleCheck, 14);
const SparklesIcon = lucideGlyph(lucideSparkles, 12);

/** The line under a record an assistant added. */
export const AddedBy = () => (
  <p className={`flex items-center gap-1.5 text-xs font-medium ${SOFT}`}>
    <SparklesIcon className="text-[#7d5a00] dark:text-[#fcd34d]" />
    Added by your assistant, for Tess Marlow
  </p>
);

export function AssistantsScene() {
  return (
    <Scene label="An AI tool is asked to write up a catchup from pasted notes. It lands on Priya’s timeline as a draft, marked with the assistant’s name">
      <Panel title="Your AI tool">
        <div className="space-y-4 p-5 text-[13px] leading-relaxed">
          <p
            className={`ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 ${GOLD_FILL}`}
          >
            Write up my catchup with Priya in livemanage from the notes below, and leave it as a
            draft.
          </p>
          <p
            className={`inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 font-mono text-xs dark:bg-slate-800 ${SOFT}`}
          >
            <DoneIcon className="text-emerald-600 dark:text-emerald-400" />
            livemanage · Priya Nair
          </p>
          <CatchupCard
            mood="good"
            day="Thursday 17 December"
            length="draft"
            title="Settled into leading the migration."
            body="Wants more time with the design team before phase two starts."
          >
            <Theme>Migration</Theme>
            <div className={`border-t pt-2.5 ${LINE}`}>
              <AddedBy />
            </div>
          </CatchupCard>
          <p className={INK}>
            Done. It is a draft, so nothing counts it until you finish it yourself.
          </p>
        </div>
      </Panel>
    </Scene>
  );
}
