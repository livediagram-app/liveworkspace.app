'use client';

// The editors' mount of Send Feedback (liveworkspace/docs/specs/007-community/feedback.md "Where it is"): each app's
// ChromeControls places it, with its app and the cluster's button classes, just left of the bell; the person's email
// comes from the app's session (an account's, or none for a guest or someone signed out). A phone's tab bar leaves the
// smiley out: the Apps drawer's Feedback tile opens the same window (registerPhoneFeedback).
import { useMemo } from 'react';
import { useDeferredAuth } from '@liveworkspace/workbench/components/providers/deferred-auth';
import { CHROME_PHONE_HIDDEN } from '@liveworkspace/workbench/components/chrome/chrome-button';
import { registerPhoneFeedback } from '@liveworkspace/workbench/components/chrome/phone-apps/phone-feedback';
import type { FeedbackApp } from '../index';
import { FeedbackButton } from './FeedbackButton';

export function FeedbackControl({ app, className }: { app: FeedbackApp; className: string }) {
  const { isSignedIn, user, getToken } = useDeferredAuth();
  const email = isSignedIn ? (user?.email ?? null) : null;
  const sender = useMemo(() => ({ email, getToken: () => getToken() }), [email, getToken]);
  return (
    // Hidden on a phone as a whole, the hover card's own wrapper with it: a hidden button inside a wrapper still in the
    // bar's row left an empty slot, and the row's gap, after Settings (Work Tracker 1990). `contents` elsewhere, so the
    // button stands in the cluster as before.
    <span className={`contents ${CHROME_PHONE_HIDDEN}`}>
      <FeedbackButton
        app={app}
        sender={sender}
        className={className}
        register={registerPhoneFeedback}
      />
    </span>
  );
}
