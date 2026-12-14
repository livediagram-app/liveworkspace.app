'use client';

// The kit the open document offers first (docs/specs/011-theme/brand-kit.md "Which kit a document offers"), for the
// pickers that lead with it: its team's, else the person's own; null outside the editor, read only, or with none.
import { useContext } from 'react';
import { EditorContext } from '@/app/document/[id]/EditorContext';
import { useOfferedKits, type OfferedKit } from './offered-kits';

export function useDocumentBrandKit(): OfferedKit | null {
  const editor = useContext(EditorContext);
  const kits = useOfferedKits(editor?.documentTeamId ?? null, !!editor && !editor.isReadOnly);
  return kits[0] ?? null;
}
