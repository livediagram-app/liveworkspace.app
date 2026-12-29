import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Create your account | livesites',
  description: 'Sign up for a livesites account to keep your sites across devices.',
};

export default function GetStartedLayout({ children }: { children: ReactNode }) {
  return children;
}
