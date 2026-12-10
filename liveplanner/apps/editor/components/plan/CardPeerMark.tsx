'use client';

// A card a person just changed: one ring pulse in their colour round its edge (liveworkspace/docs/specs/
// 011-workbench/peer-activity.md "Off the canvas"). Reads only its own card's mark, so nothing else re-renders.
import { useContext } from 'react';
import { ChangesetRevealContext } from '@liveworkspace/workbench/components/canvas/ChangesetRevealOverlay';
import { PeerMarkSpan, usePeerMark } from '@liveworkspace/workbench/hooks/collab/usePeerMarks';
import { CARD_MARK_PREFIX, CARD_MARKS_TAB } from '@/lib/peer-write-marks';

export function CardPeerMark({ id }: { id: string }) {
  const mark = usePeerMark(
    useContext(ChangesetRevealContext),
    CARD_MARKS_TAB,
    CARD_MARK_PREFIX,
    id,
  );
  return <PeerMarkSpan mark={mark} variant="ring" />;
}
