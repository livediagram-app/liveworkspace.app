'use client';

// Start a Space before anything is made (docs/specs/007-editor/new-document-route.md "Start first"): a
// `/new?category=<id>` link (a tile on Explorer Home's hero) shows Start a Space on that category, over the editor's own
// header and ground, with no Space made. Back, or its ×, leaves it with nothing made. A pick goes to `onChoose`, which
// makes the blank Space and hands the pick to its start (start-first.tsx, @liveworkspace/workbench).
import dynamic from 'next/dynamic';
import {
  StartFirstScreen as Frame,
  type StartChoice,
} from '@liveworkspace/workbench/components/start/start-first';
import { EditorHeader } from '@/components/chrome/EditorHeader';

const StartFromTemplates = dynamic(
  () => import('@/components/start/StartFromTemplates').then((m) => m.StartFromTemplates),
  { ssr: false },
);

// The pick goes to the frame, never to this.
const offered = () => {};

// No tab yet: the start's closed flag keys on a tab, and this one is never closed.
const NO_TAB = 'start-first';

export function StartFirstScreen({
  category,
  onChoose,
}: {
  category: string;
  onChoose: (choice: StartChoice) => void;
}) {
  return (
    <Frame header={<EditorHeader />} category={category} onChoose={onChoose}>
      <StartFromTemplates mode="workshop" tabId={NO_TAB} onTemplate={offered} />
    </Frame>
  );
}
