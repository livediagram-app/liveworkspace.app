'use client';

// Start Planning before anything is made (docs/specs/007-editor/new-project-route.md "Start first"): a
// `/new?category=<id>` link (a tile on Explorer Home's hero) shows Start Planning on that category, over the editor's
// own header and ground, with no plan made. Back leaves it with nothing made. A pick goes to `onChoose`, which makes the
// blank plan and hands the pick to its Start Planning (start-first.tsx, @liveworkspace/workbench).
import dynamic from 'next/dynamic';
import {
  StartFirstScreen as Frame,
  type StartChoice,
} from '@liveworkspace/workbench/components/start/start-first';
import { EditorHeader } from '@/components/chrome/EditorHeader';

// Plan's UI loads only when it is drawn (docs/specs/026-plan/plan-mode.md "Cost").
const PlanBoardPicker = dynamic(
  () => import('@/components/plan/PlanBoardPicker').then((m) => m.PlanBoardPicker),
  { ssr: false },
);

// Every choice is offered, as on a new plan's first tab for its owner: the pick goes to the frame, never to these.
const offered = () => {};

export function StartFirstScreen({
  category,
  onChoose,
}: {
  category: string;
  onChoose: (choice: StartChoice) => void;
}) {
  return (
    <Frame header={<EditorHeader />} category={category} onChoose={onChoose}>
      <PlanBoardPicker
        onPick={offered}
        onPickSheet={offered}
        onDashboard={offered}
        onTemplate={offered}
        onVisualisation={offered}
        onForm={offered}
        onSession={offered}
        onImport={offered}
        onDescribe={offered}
        onDescribeForm={offered}
      />
    </Frame>
  );
}
