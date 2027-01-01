import { lucideBell, lucideSparkles } from '@liveworkspace/icons/lucide';
import { INK, LINE, Panel, Scene, SOFT } from '@livepeople/ui/scene/kit';
import { lucideGlyph } from '@/site';

const SparklesIcon = lucideGlyph(lucideSparkles, 16);
const BellIcon = lucideGlyph(lucideBell, 14);

const TO_BRING = [
  'Ask how the design intro went',
  'The search clean-up is overdue: does it still need Owen?',
  'Two projects at once came up twice. What could move?',
];

export function AiHelpScene() {
  return (
    <Scene label="Prepare With AI before a catchup with Priya: three things to bring up, drafted from her records, each of which can be added as a reminder">
      <Panel
        title="Prepare With AI"
        aside={<SparklesIcon className="text-[#7d5a00] dark:text-[#fcd34d]" />}
      >
        <div className="space-y-3 p-5">
          <p className={`text-[13px] ${SOFT}`}>
            A draft for you to check. Nothing is kept until you choose it.
          </p>
          {TO_BRING.map((line) => (
            <div
              key={line}
              className={`flex items-center gap-3 rounded-xl border p-3 text-[13px] leading-snug ${LINE} ${INK}`}
            >
              <p className="min-w-0 flex-1">{line}</p>
              <span className={`flex shrink-0 items-center gap-1.5 text-xs font-semibold ${SOFT}`}>
                <BellIcon />
                Add Reminder
              </span>
            </div>
          ))}
        </div>
      </Panel>
    </Scene>
  );
}
