'use client';

// The start before anything is made (docs/specs/007-editor/new-document-route.md "Start first"): a
// `/new?category=<id>` link (a tile on Explorer Home's hero, with its `?mode=`) shows that mode's start on that
// category, over the editor's own header and ground, with no canvas made. Back leaves it with nothing made. A pick goes
// to `onChoose`, which makes the mode's blank and hands the pick to its start (start-first.tsx, @liveworkspace/workbench).
import dynamic from 'next/dynamic';
import type { EditorMode } from '@livediagram/document';
import {
  StartFirstScreen as Frame,
  type StartChoice,
} from '@liveworkspace/workbench/components/start/start-first';
import { EditorHeader } from '@/components/chrome/EditorHeader';

const StartFromTemplates = dynamic(
  () => import('@/components/start/StartFromTemplates').then((m) => m.StartFromTemplates),
  { ssr: false },
);

// The pick goes to the frame, never to these.
const offered = () => {};

// No tab yet: the start's closed flag keys on a tab, and this one is never closed.
const NO_TAB = 'start-first';

export function StartFirstScreen({
  mode,
  category,
  onChoose,
}: {
  mode: EditorMode;
  category: string;
  onChoose: (choice: StartChoice) => void;
}) {
  return (
    <Frame header={<EditorHeader />} category={category} onChoose={onChoose}>
      <StartFromTemplates
        mode={mode}
        tabId={NO_TAB}
        onTemplate={offered}
        onOtherModeTemplate={offered}
      />
    </Frame>
  );
}
