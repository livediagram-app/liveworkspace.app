'use client';

// Opens Describe from outside Contents (docs/specs/007-editor/describe-a-document.md "Where it starts"; describe-a-page.md
// "A guest"): a start tile's ask, once its blank page is on the tab, and a guest's sign-in coming back, read from the
// address once. Mounted with the canvas chrome in Pages, drawing nothing until an ask comes; the ask waits for sign-in
// to answer and for a page of its kind, then is taken, so it opens once. Signed in, an Editor gets the dialog over
// the page named; a guest gets the sign-in gate. Anyone who cannot add pages gets nothing.
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { pageKindOf, type PageKind } from '@livedocuments/document';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useEditorAiScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import { tabIsBlank } from './describe-scope';
import { useAuthLoaded } from './use-auth-loaded';
import {
  adoptDescribeAskFromAddress,
  takeDescribeRequest,
  useDescribeRequest,
  type DescribeAsk,
} from './describe-request';

const DescribeHost = dynamic(() => import('./DescribeHost').then((m) => m.DescribeHost), {
  ssr: false,
});
const DescribeSignInGate = dynamic(
  () => import('./DescribeSignInGate').then((m) => m.DescribeSignInGate),
  { ssr: false },
);

type Opened = { ask: DescribeAsk; kind: PageKind; guest: boolean };

export function DescribeRequestHost({ view }: { view: PagesModeView }) {
  const { signedIn } = useEditorAiScope();
  const authLoaded = useAuthLoaded();
  const ask = useDescribeRequest();
  // No AI: an ask is taken and dropped, and an open Describe closes.
  const aiEnabled = useAiEnabled();
  const [opened, setOpened] = useState<Opened | null>(null);
  useEffect(adoptDescribeAskFromAddress, []);

  const last = view.pages.at(-1);
  const kind = last ? pageKindOf(last) : null;
  // An Editor's: the view's page edits take a drafted page (a Participant's and a Viewer's do not).
  const canAdd = !!view.edit?.addDraftedPage;
  useEffect(() => {
    if (!ask || opened || !authLoaded || !kind) return;
    // A start tile's ask waits for its kind's blank page to land.
    if (ask.kind && ask.kind !== kind) return;
    takeDescribeRequest();
    if (!canAdd || !aiEnabled) return;
    // A send runs on its own new document's one blank page (describe-a-document.md "Another app's Send To"): a
    // fragment on a document that already holds pages opens nothing, so a link can never build into it unasked.
    if (ask.auto && !tabIsBlank(view, kind)) return;
    // oxlint-disable-next-line react/set-state-in-effect -- an ask from outside, taken once
    setOpened({ ask, kind, guest: !signedIn });
  }, [ask, opened, authLoaded, kind, canAdd, signedIn, aiEnabled, view]);

  if (!opened || !aiEnabled) return null;
  const close = () => setOpened(null);
  if (opened.guest) {
    return <DescribeSignInGate kind={opened.kind} ask={opened.ask} onClose={close} />;
  }
  return (
    <DescribeHost
      kind={opened.kind}
      view={view}
      scope={opened.ask.scope}
      fromStart={!!opened.ask.kind}
      {...(opened.ask.prompt ? { prompt: opened.ask.prompt, auto: !!opened.ask.auto } : {})}
      onClose={close}
      {...(opened.ask.pageId ? { pageId: opened.ask.pageId } : {})}
    />
  );
}
