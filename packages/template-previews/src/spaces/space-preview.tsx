import type { ReactElement } from 'react';
import { blankSpacePreview } from './blank-space';
import { documentRoomPreview } from './document-room';
import { loungeRoomPreview } from './lounge-rooms';
import { officeRoomPreview } from './office-rooms';

// The pictures of the livehuddle Spaces a new Meeting can have behind it (liveworkspace/docs/specs/004-index/
// item-calls.md "The room behind a new Meeting"): one drawing of each, shown by livehuddle's start and by Settings ›
// Calls in every app. Every other Space's picture is livehuddle's own (its template-previews).

/** A Space template's picture by its kind, or null for one drawn elsewhere (or not at all). */
export const spacePreview = (kind: string): ReactElement | null =>
  officeRoomPreview(kind) ??
  loungeRoomPreview(kind) ??
  documentRoomPreview(kind) ??
  blankSpacePreview(kind);
