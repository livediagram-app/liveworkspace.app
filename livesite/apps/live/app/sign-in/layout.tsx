import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Sign in | livesite',
  description: 'Sign in to your livesite account to keep your designs across devices.',
};

export default function SignInLayout({ children }: { children: ReactNode }) {
  return children;
}
