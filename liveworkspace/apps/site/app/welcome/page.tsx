import type { Metadata } from 'next';
import { WelcomeFlow } from '@/components/welcome/WelcomeFlow';
import { ACCOUNT_PAGE_METADATA } from '@/lib/account-metadata';
import '@liveworkspace/explorer/work-art.css';
import './welcome-motion.css';

// The first-run setup (liveworkspace/docs/specs/003-accounts/onboarding.md): a new account's welcome, right after it
// is made, and the same six steps again from Help and Settings. A signed-in page of its own, kept out of search.

export const metadata: Metadata = {
  ...ACCOUNT_PAGE_METADATA,
  title: 'Welcome · liveworkspace',
  alternates: { canonical: '/welcome' },
};

export default function WelcomePage() {
  return <WelcomeFlow />;
}
