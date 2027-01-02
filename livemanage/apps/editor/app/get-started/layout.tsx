import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Create your account | livemanage',
  description:
    'Sign up for a livemanage account to keep a timeline for each person you look after.',
};

export default function GetStartedLayout({ children }: { children: ReactNode }) {
  return children;
}
