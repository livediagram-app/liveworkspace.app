import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { explorerPath, type ExplorerView } from '@liveworkspace/explorer';

// Every Explorer view's address is a page here (ExplorerShell, the layout, draws the view from the address; each page
// is empty): a view whose section has no page is a 404 on a reload, a shared link or a move to it.
const VIEWS: ExplorerView[] = [
  { kind: 'home' },
  { kind: 'dashboard' },
  { kind: 'all' },
  { kind: 'recent' },
  { kind: 'shared' },
  { kind: 'trash' },
  { kind: 'usage' },
  { kind: 'people' },
  { kind: 'archived' },
  { kind: 'inbox' },
  { kind: 'search', q: 'x' },
  { kind: 'folder', id: 'f1' },
  { kind: 'team', id: 't1' },
  { kind: 'invites' },
  { kind: 'organisation', id: 'o1' },
  { kind: 'gallery' },
  { kind: 'shape-libraries' },
  { kind: 'walkthroughs' },
  { kind: 'brand' },
  { kind: 'offline' },
];

describe('the Explorer’s addresses', () => {
  it.each(VIEWS.map((view) => [view.kind, view] as const))('%s has a page', (_, view) => {
    const section = new URL(explorerPath(view), 'https://x.test').pathname.replace(
      /^\/explorer\/?/,
      '',
    );
    expect(existsSync(join(__dirname, section, 'page.tsx')), `/explorer/${section}`).toBe(true);
  });
});
