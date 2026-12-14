'use client';

// Whether sign-in has answered (the editor's `authLoaded`), so a signed-in Editor's Describe never wears the guest's
// Sign In badge as the page opens (describe-a-page.md "A guest"). Read from the editor's chrome store where there is
// one; Contents drawn on its own (its tests, a preview) has none, and is then taken as not answered: no guest badge.
import { useContext } from 'react';
import { useStoreSlice } from '@liveworkspace/workbench/hooks/ui/useStoreSlice';
import { EditorChromeContext } from '@/app/document/[id]/EditorContext';

type AuthRead = {
  get: () => { authLoaded: boolean } | null;
  subscribe: (l: () => void) => () => void;
};

const NO_CHROME: AuthRead = { get: () => null, subscribe: () => () => {} };
const answered = (s: { authLoaded: boolean } | null) => s?.authLoaded ?? false;

export function useAuthLoaded(): boolean {
  const store = useContext(EditorChromeContext) as AuthRead | null;
  return useStoreSlice(store ?? NO_CHROME, answered);
}
