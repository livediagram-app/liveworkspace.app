'use client';

// What a guest Editor's press of Describe opens (docs/specs/007-editor/describe-a-page.md "A guest"): the shared Sign In
// screen (liveworkspace/docs/specs/011-workbench/sync-and-sign-in-screens.md), naming Describe as what asked. Sign In
// comes back to this very document with the dialog asked open over the page here (describe-request.ts). Loaded on the
// press.
import { authHrefWithReturn } from '@liveworkspace/workbench/components/chrome/auth-routes';
import { GateDialog } from '@liveworkspace/workbench/components/gate/GateDialog';
import type { PageKind } from '@livedocuments/document';
import { DESCRIBE_DOCUMENT_WORDS } from './describe-document-words';
import { DESCRIBE_PAGE_WORDS } from './describe-page-words';
import { describeSignInHref, type DescribeAsk, type DescribeScope } from './describe-request';
import { describesWhole } from './describe-scope';

const signIn = (returnTo: string) => authHrefWithReturn('/sign-in/', returnTo);

// The words of what was asked for: Describe a Deck's from a start tile or the switch's whole side (describe-a-document.md
// "Who"), else Describe a Slide's.
const gateWords = (kind: PageKind, scope: DescribeScope) =>
  scope === 'document' && describesWhole(kind)
    ? DESCRIBE_DOCUMENT_WORDS[kind]
    : DESCRIBE_PAGE_WORDS[kind];

export function DescribeSignInGate({
  kind,
  ask,
  onClose,
}: {
  kind: PageKind;
  ask: DescribeAsk;
  onClose: () => void;
}) {
  return (
    <GateDialog
      kind="sign_in"
      app="livedocuments"
      tool={gateWords(kind, ask.scope).title}
      signInHref={describeSignInHref(window.location, ask, signIn)}
      onClose={onClose}
    />
  );
}
