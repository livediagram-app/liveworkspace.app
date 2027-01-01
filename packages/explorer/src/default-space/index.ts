// The question of where new files go, for whatever makes one (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The
// default space"): the index client calls this when the index says the person is out of their default space, wherever on
// the page the file was asked for, so no screen that makes files draws it itself.

import { createElement } from 'react';
import type { TeamsHost } from '../data/teams';

type Host = Pick<TeamsHost, 'myTeams' | 'setDefaultSpace'>;

// One question at a time: whatever else is made meanwhile waits on the same answer.
let asking: Promise<boolean> | null = null;

async function ask(host: Host): Promise<boolean> {
  const [{ createRoot }, { PickSpaceDialog }] = await Promise.all([
    import('react-dom/client'),
    import('./PickSpaceDialog'),
  ]);
  const at = document.createElement('div');
  document.body.append(at);
  const root = createRoot(at);
  try {
    return await new Promise<boolean>((resolve) => {
      root.render(createElement(PickSpaceDialog, { host, onDone: resolve }));
    });
  } finally {
    root.unmount();
    at.remove();
  }
}

/** Asks for a default space, and answers whether they picked one. A host that can't set one asks nothing. */
export function askDefaultSpace(host: Host): Promise<boolean> {
  if (!host.setDefaultSpace) return Promise.resolve(false);
  return (asking ??= ask(host).finally(() => {
    asking = null;
  }));
}
