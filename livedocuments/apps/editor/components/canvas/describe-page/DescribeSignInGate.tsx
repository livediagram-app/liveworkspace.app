'use client';

// What a guest Editor's press of Describe opens (docs/specs/007-editor/describe-a-page.md "A guest"): the gate every
// tool that needs an account opens (the workbench's SyncGateDialog over this app's Sync prompt, as Automations' does),
// under Describe's own header art and title: Sign In Needed, what it does, Sign In and Cancel. Sign In comes back to
// this very document with the dialog asked open over the page here (describe-request.ts). Loaded on the press.
import { toolGateCopy } from '@liveworkspace/workbench/lib/tool-gate-copy';
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { SyncGateDialog } from '@liveworkspace/workbench/components/dialogs/SyncGateDialog';
import type { PageKind } from '@livedocuments/document';
import { SyncDocumentPrompt } from '@/components/dialogs/SyncDocumentPrompt';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { DESCRIBE_PAGE_WORDS } from './describe-page-words';
import { describePageHeroArt } from './DescribePageHeroArt';
import { describeSignInHref, type DescribeAsk } from './describe-request';

const signIn = (returnTo: string) => authHrefWithReturn('/sign-in/', returnTo);

/** What the gate says: what Describe does, then the platform's one line for a tool that needs an account. */
export function describeGateMessage(kind: PageKind): string {
  const words = DESCRIBE_PAGE_WORDS[kind];
  return `${words.explain} ${toolGateCopy('sign_in', words.title, 'Document').body}`;
}

export function DescribeSignInGate({
  kind,
  ask,
  onClose,
}: {
  kind: PageKind;
  ask: DescribeAsk;
  onClose: () => void;
}) {
  const words = DESCRIBE_PAGE_WORDS[kind];
  return (
    <SyncGateDialog
      title={words.title}
      help={<HelpArticleLink article="describeAPage" size="md" />}
      promptTitle={toolGateCopy('sign_in', words.title, 'Document').title}
      message={describeGateMessage(kind)}
      onSyncToCloud={async () => {}}
      signInHref={describeSignInHref(window.location, ask, signIn)}
      onClose={onClose}
      Prompt={SyncDocumentPrompt}
      art={describePageHeroArt}
    />
  );
}
