import { AppWindow, BLUE, INK, Pill, Scene, SOFT } from '@livepeople/ui/scene/kit';
import { PerformanceCard } from '@livepeople/ui/scene/timeline';

export function PerformanceScene() {
  return (
    <Scene label="Priya’s performance entries in blue: two marked Good and one marked Bad, each with its date and what happened">
      <AppWindow tab="Performance">
        <div className="space-y-3 p-3 @lg:p-5">
          <div className="flex flex-wrap items-center gap-2 pb-1">
            <p className={`mr-auto text-base font-bold ${INK}`}>
              Performance <span className={`text-xs font-normal ${SOFT}`}>This half year</span>
            </p>
            <Pill tone={BLUE}>
              <span className="text-optical-line">4 good, 1 bad</span>
            </Pill>
          </div>
          <PerformanceCard
            good
            title="Led the Checkout Migration"
            day="Friday 11 December"
            body="Moved every market across with no incidents a customer saw, and kept support up to date each day."
          />
          <PerformanceCard
            good={false}
            title="Release notes went out late"
            day="Tuesday 3 November"
            body="Two releases in a row. We agreed she would draft them before the freeze, not after it."
          />
          <PerformanceCard
            good
            title="Coached Ella through her first launch"
            day="Wednesday 14 October"
            body="Paired on the rollout plan, then stepped back and let Ella run the day."
          />
        </div>
      </AppWindow>
    </Scene>
  );
}
