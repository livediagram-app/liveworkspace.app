'use client';

// The visitor name prompt (docs/specs/007-editor/new-document-route.md), every editor's
// (@liveworkspace/workbench/components/palette/IdentityPrompt), with this one's noun and help.
import type { ComponentProps } from 'react';
import { IdentityPrompt as SharedIdentityPrompt } from '@liveworkspace/workbench/components/palette/IdentityPrompt';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

type IdentityPromptProps = Pick<
  ComponentProps<typeof SharedIdentityPrompt>,
  'participant' | 'lockedName' | 'onJoin' | 'onCancel'
> & {
  // Greets the visitor by the document ("Welcome to 'API sketch'").
  documentName?: string;
};

export function IdentityPrompt({ documentName, ...rest }: IdentityPromptProps) {
  return (
    <SharedIdentityPrompt
      {...rest}
      noun="document"
      help={<HelpArticleLink article="guestIdentity" variant="header" />}
      itemName={documentName}
      canComment
    />
  );
}
