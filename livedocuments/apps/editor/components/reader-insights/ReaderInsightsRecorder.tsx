'use client';

// The recorder as a leaf that renders nothing, so its own state never re-renders the pages around it, and that
// stays out of a render with no editor chrome (the pages' unit renders) instead of throwing there.
import { useContext } from 'react';
import type { LaidOutPage } from '@livedocuments/document';
import { EditorChromeContext } from '@/app/document/[id]/EditorContext';
import { useReaderInsightsRecorder } from './useReaderInsightsRecorder';

function Recorder({ pages }: { pages: readonly LaidOutPage[] }) {
  useReaderInsightsRecorder(pages);
  return null;
}

export function ReaderInsightsRecorder({ pages }: { pages: readonly LaidOutPage[] }) {
  return useContext(EditorChromeContext) ? <Recorder pages={pages} /> : null;
}
