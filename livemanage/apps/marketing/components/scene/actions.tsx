import type { ReactNode } from 'react';
import { Banner } from '@livemanage/ui/scene/banner';
import { Action, AppWindow, CARD, INK, Primary, Scene } from '@livemanage/ui/scene/kit';

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className={`space-y-3 p-4 ${CARD}`}>
    <p className={`text-[13px] font-semibold ${INK}`}>{title}</p>
    {children}
  </div>
);

export function ActionsScene() {
  return (
    <Scene label="Priya’s Actions: one overdue, two still open with who does each and when, and one done">
      <AppWindow tab="Actions">
        <div className="space-y-3 p-3 @lg:p-4">
          <Banner />
          <div className="flex items-center justify-between gap-3">
            <p className={`text-base font-semibold ${INK}`}>Actions</p>
            <Primary>Add Action</Primary>
          </div>
          <Group title="Overdue">
            <Action who="SO" due="Due 22 Dec, from a catchup" late>
              Move search clean-up to Owen
            </Action>
          </Group>
          <Group title="Next 7 Days">
            <Action who="SO" due="Due 8 Jan, from a journey">
              Introduce Priya to the design leads
            </Action>
            <Action who="PN" due="Due 12 Jan">
              Draft the phase two plan
            </Action>
          </Group>
          <Group title="Finished">
            <Action who="PN" done>
              Write up the migration for the team
            </Action>
          </Group>
        </div>
      </AppWindow>
    </Scene>
  );
}
