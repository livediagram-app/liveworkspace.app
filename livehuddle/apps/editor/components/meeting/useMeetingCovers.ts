'use client';

// The Meeting view over a Space (docs/specs/012-collaboration/meetings.md "The room behind it"): it is what you came for,
// so the opening screen goes as soon as it is drawn (FirstLoadCurtain) while the room is built underneath; and once the
// room's first whole frame is ready it draws no more, its people and dog included, until you go to it. A furnished room
// then costs a call neither its opening nor its battery.
import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { holdSceneFrames } from '@/components/canvas/real-3d/frame-end';
import { setMeetingShown } from '@/lib/meeting/meeting-store';
import { sceneReady } from '@/lib/real-3d/scene-ready';

export function useMeetingCovers(): void {
  useLayoutEffect(() => {
    setMeetingShown(true);
    return () => setMeetingShown(false);
  }, []);
  const built = useSyncExternalStore(
    sceneReady.subscribe,
    () => sceneReady.state === 'ready',
    () => false,
  );
  useEffect(() => (built ? holdSceneFrames() : undefined), [built]);
}
