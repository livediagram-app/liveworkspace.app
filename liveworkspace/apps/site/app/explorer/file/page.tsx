import type { Metadata } from 'next';

// A file open over the Explorer, at `/file/<id>` (one-explorer.md "A file's own address"): served from here so the Explorer
// behind it is the very one its views share (ExplorerShell, the layout), and closing it never loads the page again.
export const metadata: Metadata = { title: 'File · liveworkspace' };

export default function Page() {
  return null;
}
