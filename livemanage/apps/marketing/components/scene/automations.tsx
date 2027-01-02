import { lucideMail, lucideZap } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import {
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
} from '@livemanage/ui/scene/kit';

const ZapIcon = lucideGlyph(lucideZap, 16);
const MailIcon = lucideGlyph(lucideMail, 16);

export function RuleStep({
  icon,
  when,
  children,
}: {
  icon: 'when' | 'then';
  when: string;
  children: string;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border bg-white p-3 dark:bg-slate-900 ${LINE}`}
    >
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${GOLD}`}>
        {icon === 'when' ? <ZapIcon /> : <MailIcon />}
      </span>
      <div className="min-w-0 text-[13px] leading-snug">
        <p className={`text-xs ${SOFT}`}>{when}</p>
        <p className={`font-semibold ${INK}`}>{children}</p>
      </div>
    </div>
  );
}

const LEFT_OUT = ['How it felt', 'Unmarked notes', 'Performance', 'Themes', 'Reminders'];

export function AutomationsScene() {
  return (
    <Scene label="A rule that emails a summary after a catchup, and the preview of that email: one agreed action and the one part marked to share. The mood, other notes, performance, themes and reminders are left out">
      <Panel
        title="Catchup Summary"
        aside={
          <Pill tone="bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
            <span className="text-optical-line">Off Until You Set It Up</span>
          </Pill>
        }
      >
        <div className="space-y-4 p-5">
          <div className="grid gap-2 @md:grid-cols-2">
            <RuleStep icon="when" when="When">
              A catchup is finished
            </RuleStep>
            <RuleStep icon="then" when="Then">
              Email the summary
            </RuleStep>
          </div>
          <div className={`rounded-xl border p-4 text-[13px] leading-relaxed ${LINE} ${INK}`}>
            <p className={`border-b pb-2 text-xs ${LINE} ${SOFT}`}>
              Preview · To priya@example.com
            </p>
            <p className="mt-3 text-[15px] font-semibold">Our catchup on 17 December</p>
            <p className="mt-2 font-semibold">Agreed actions</p>
            <p>Introduce Priya to the design leads, by 8 January</p>
            <p className="mt-2 font-semibold">What we agreed to try</p>
            <p>An hour with the design team every fortnight, starting in January.</p>
          </div>
          <div className="space-y-2">
            <Label>Never in it</Label>
            <div className="flex flex-wrap gap-1.5">
              {LEFT_OUT.map((what) => (
                <span
                  key={what}
                  className={`rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-xs dark:border-slate-600 ${SOFT}`}
                >
                  <span className="text-optical-line">{what}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className={`flex justify-end gap-2 border-t px-5 py-3 ${LINE}`}>
          <Quiet>Leave Off</Quiet>
          <Primary>Turn On</Primary>
        </div>
      </Panel>
    </Scene>
  );
}
