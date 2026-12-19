import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Create your account | livesite',
  description: 'Sign up for a livesite account to keep your designs across devices.',
};

export default function GetStartedLayout({ children }: { children: ReactNode }) {
  return children;
}
