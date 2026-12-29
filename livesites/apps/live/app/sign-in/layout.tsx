import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Sign in | livesites',
  description: 'Sign in to your livesites account to keep your sites across devices.',
};

export default function SignInLayout({ children }: { children: ReactNode }) {
  return children;
}
