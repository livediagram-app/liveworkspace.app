import type { Metadata } from 'next';
import { SharedFilePage } from '@/components/files/SharedFilePage';
import '../../explorer/explorer.css';

// A file's share link, `/file/share/<code>` (one-explorer.md "A file's own address"). One static shell for every link: the
// page reads the code from the address. Never indexed, and no Referer, since the address is the link.
export const metadata: Metadata = {
  title: 'File · liveworkspace',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return <SharedFilePage />;
}
