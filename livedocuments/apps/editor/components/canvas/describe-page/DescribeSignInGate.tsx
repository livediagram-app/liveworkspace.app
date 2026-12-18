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
import { DESCRIBE_DOCUMENT_WORDS } from './describe-document-words';
import { DESCRIBE_PAGE_WORDS } from './describe-page-words';
import { describePageHeroArt } from './DescribePageHeroArt';
import { describeSignInHref, type DescribeAsk, type DescribeScope } from './describe-request';
import { describesWhole } from './describe-scope';

const signIn = (returnTo: string) => authHrefWithReturn('/sign-in/', returnTo);

// The words of what was asked for: Describe a Deck's from a start tile or the switch's whole side (describe-a-document.md
// "Who"), else Describe a Slide's.
const gateWords = (kind: PageKind, scope: DescribeScope) =>
  scope === 'document' && describesWhole(kind)
    ? { ...DESCRIBE_DOCUMENT_WORDS[kind], help: 'describeADocument' as const }
    : { ...DESCRIBE_PAGE_WORDS[kind], help: 'describeAPage' as const };

/** What the gate says: what Describe does, then the platform's one line for a tool that needs an account. */
export function describeGateMessage(kind: PageKind, scope: DescribeScope = 'page'): string {
  const words = gateWords(kind, scope);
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
  const words = gateWords(kind, ask.scope);
  return (
    <SyncGateDialog
      title={words.title}
      help={<HelpArticleLink article={words.help} variant="header" />}
      promptTitle={toolGateCopy('sign_in', words.title, 'Document').title}
      message={describeGateMessage(kind, ask.scope)}
      onSyncToCloud={async () => {}}
      signInHref={describeSignInHref(window.location, ask, signIn)}
      onClose={onClose}
      Prompt={SyncDocumentPrompt}
      art={describePageHeroArt}
    />
  );
}
