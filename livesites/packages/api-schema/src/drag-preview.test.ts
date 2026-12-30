import { expect, it } from 'vitest';
import { isPresenceOpKind } from './index';

// docs/specs/008-canvas/drag-preview.md "Live movement for collaborators": a dragger's preview travels as presence.
// @liveworkspace/element-model tests what it carries.
it('is presence: unordered, never logged or replayed', () => {
  expect(isPresenceOpKind('drag-preview')).toBe(true);
});
