'use client';

// What Home's dashboard draws while a widget's code or read is on its way, and with nothing on Home at all.

import { SKELETON } from '../../ui/classes';
import { useExplorer } from '../context';
import { EmptyPane } from '../EmptyPane';
import { createAt } from '../NewChoices';
import { DashPanel } from './DashPanel';

const HOME_PLACE = { folderId: null, teamId: null };

// Continue's and Pinned's place while Home reads.
export const TopSkeleton = () => <div aria-hidden className={`h-72 rounded-[20px] ${SKELETON}`} />;

export function WidgetSkeleton({ id, title }: { id: string; title: string }) {
  return (
    <DashPanel id={id} title={title} busy>
      <div aria-hidden className="flex flex-col gap-2 p-2">
        <div className={`h-10 ${SKELETON}`} />
        <div className={`h-10 ${SKELETON}`} />
      </div>
    </DashPanel>
  );
}

// Nothing on Home at all: the Explorer's one empty state for the whole view, its New the header's Create's rows.
export function HomeNothing() {
  const { words, onCreate } = useExplorer();
  return (
    <div data-home-nothing="">
      <EmptyPane
        view={{ kind: 'home' }}
        words={words}
        onCreate={createAt(onCreate, HOME_PLACE)}
        uploadTo={HOME_PLACE}
      />
    </div>
  );
}
