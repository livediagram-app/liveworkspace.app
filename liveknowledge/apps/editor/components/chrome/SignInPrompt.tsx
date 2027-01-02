'use client';

// The Explorer's sign-in prompt for a guest, every editor's (@liveworkspace/workbench/components/chrome/SignInPrompt),
// with this one's words and the key its dismissal is kept under.
import type { ReactNode } from 'react';
import { SignInPrompt as SharedSignInPrompt } from '@liveworkspace/workbench/components/chrome/SignInPrompt';

export function SignInPrompt(props: { fallback?: ReactNode; bar?: boolean }) {
  return (
    <SharedSignInPrompt
      {...props}
      things="knowledgebases"
      dismissKey="liveknowledge:v2:signin-prompt-dismissed"
    />
  );
}
