import { Suspense } from 'react';
import { OpeningScreen } from '@/components/chrome/OpeningScreen';
import EditorPage from '../../editor-page';
import { EDITOR_VIEWPORT } from '@liveworkspace/workbench/lib/page-viewport';

// The Preview's addresses, /site/<id>/preview and /site/<id>/preview/<route> (docs/specs/004-interface-design/site-editor.md
// "Preview"), on the dev server. In production the live worker serves every /site/* address the one placeholder
// editor page (docs/specs/007-editor/new-site-route.md "Path scheme"), which draws the Preview from the address; this
// route is the same page for the dev server, which has no worker in front. One placeholder entry for the export.
export const generateStaticParams = async () => [{ id: 'placeholder', route: ['placeholder'] }];

export const viewport = EDITOR_VIEWPORT;

export default function Page() {
  return (
    <Suspense fallback={<OpeningScreen />}>
      <EditorPage />
    </Suspense>
  );
}
