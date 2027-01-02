// A focused player's keys (liveworkspace/docs/specs/006-media/file-viewer.md "Keys"): the arrows seek in place of moving to
// another file. Space is the viewer's (use-player.ts), which a focused button keeps for itself.

import type { KeyboardEvent } from 'react';
import { SEEK_S, type Player } from './use-player';

export function playerKeys(player: Player) {
  return (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') player.nudge(-SEEK_S);
    else if (e.key === 'ArrowRight') player.nudge(SEEK_S);
    else if (e.key === 'Home') player.seek(0);
    else if (e.key === 'End') player.seek(player.length);
    else return;
    e.preventDefault();
  };
}
