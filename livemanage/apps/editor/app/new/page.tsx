'use client';

import dynamic from 'next/dynamic';

// Drawn in the browser alone: what it starts with is in the address.
const NewPerson = dynamic(() => import('@/components/new/NewPerson'), { ssr: false });

export default function Page() {
  return <NewPerson />;
}
