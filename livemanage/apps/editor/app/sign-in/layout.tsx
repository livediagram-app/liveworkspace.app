import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Sign in | livemanage',
  description:
    'Sign in to your livemanage account to keep a timeline for each person you look after.',
};

export default function SignInLayout({ children }: { children: ReactNode }) {
  return children;
}
