'use client';

// Where a workspace frame is, told to its workbench (each product's docs/specs/013-workspace/workbench-embeds.md
// "Workbench messages", blueprint "Workspace messages", WB63): `<prefix>:place` after every move and whenever a field
// of the place changes, never twice with the same fields. The Explorer reports its views, the editor its item; this
// is the one sender. Logged by view only, never a name.
import { useCallback, useRef } from 'react';
import { debugLog } from '../../lib/debug-log';

export function createWorkspacePlaceMessages<Place extends { type: string; v: 1; view: string }>(
  type: Place['type'],
) {
  type Fields = Omit<Place, 'type' | 'v'>;
  return function useWorkspacePlaceMessages(port: {
    send: (message: Place) => void;
  }): (fields: Fields) => void {
    const lastSent = useRef<string | null>(null);
    return useCallback(
      (fields: Fields) => {
        const message = { type, v: 1, ...fields } as unknown as Place;
        const key = JSON.stringify(message);
        if (key === lastSent.current) return;
        lastSent.current = key;
        port.send(message);
        debugLog('[workbench] place', { view: message.view });
      },
      [port],
    );
  };
}
