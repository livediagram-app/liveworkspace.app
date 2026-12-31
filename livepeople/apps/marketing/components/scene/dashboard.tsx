import type { ReactNode } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import { Banner } from '@livepeople/ui/scene/banner';
import { Action, AppWindow, CARD, GOLD, INK, LINE, Scene, SOFT } from '@livepeople/ui/scene/kit';
import { Face, type Mood } from '@livepeople/ui/scene/mood';

export const CONNECTED = [
  { app: 'livediagram', name: 'Career Map Workshop' },
  { app: 'liveplanner', name: 'Phase Two Plan' },
  { app: 'livedocuments', name: 'Staff Engineer Expectations' },
] as const;

export function ConnectedFile({ app, name }: (typeof CONNECTED)[number]) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-lg border bg-white px-3 py-2 dark:bg-slate-900 ${LINE}`}
    >
      <BrandMark app={app} className="size-5 shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className={`truncate text-[13px] font-medium ${INK}`}>{name}</p>
        <p className={`text-[11px] ${SOFT}`}>{app}</p>
      </div>
    </div>
  );
}

const LAST_SIX: readonly Mood[] = ['okay', 'good', 'okay', 'tough', 'good', 'great'];

export function LastSix({ size = 26 }: { size?: number }) {
  return (
    <div className="flex items-center justify-between">
      {LAST_SIX.map((mood, i) => (
        <Face key={i} mood={mood} size={size} />
      ))}
    </div>
  );
}

const Widget = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className={`space-y-3 p-4 ${CARD}`}>
    <p className={`text-[13px] font-semibold ${INK}`}>{title}</p>
    {children}
  </div>
);

export function DashboardScene() {
  return (
    <Scene label="Priya’s Dashboard: her last six catchups, the next one, open actions, and files from livediagram, liveplanner and livedocuments connected to her">
      <AppWindow tab="Dashboard">
        <div className="space-y-3 p-3 @lg:p-4">
          <Banner />
          <div className="grid gap-3 @md:grid-cols-2">
            <Widget title="Last Six Catchups">
              <LastSix />
            </Widget>
            <Widget title="Next Catchup">
              <div className="flex items-center gap-3">
                <span
                  className={`flex size-10 shrink-0 flex-col items-center justify-center rounded-lg leading-none ${GOLD}`}
                >
                  <span className="text-[9px] font-semibold">Dec</span>
                  <span className="mt-0.5 text-base font-bold">31</span>
                </span>
                <p className={`text-[13px] leading-snug ${SOFT}`}>
                  Today at 10:30
                  <br />2 reminders waiting
                </p>
              </div>
            </Widget>
            <Widget title="Connected Files">
              <div className="space-y-2">
                {CONNECTED.map((file) => (
                  <ConnectedFile key={file.name} {...file} />
                ))}
              </div>
            </Widget>
            <Widget title="Open Actions">
              <Action who="SO" due="Due 22 Dec, overdue" late>
                Move search clean-up to Owen
              </Action>
              <Action who="SO" due="Due 8 Jan">
                Introduce Priya to the design leads
              </Action>
              <Action who="PN" due="Due 12 Jan">
                Draft the phase two plan
              </Action>
            </Widget>
          </div>
        </div>
      </AppWindow>
    </Scene>
  );
}
