import { describe, expect, it } from 'vitest';
import { resolveEditorCapabilities } from './editor-capabilities';

// docs/specs/013-workspace/share-roles.md "What a Participant changes", as the editor renders it.
const ME = 'a'.repeat(32);

describe('resolveEditorCapabilities', () => {
  it('gives an Editor everything', () => {
    const can = resolveEditorCapabilities({ level: 'edit', adderKey: null });
    expect(can).toEqual({ level: 'edit', takePart: true, addContent: true });
  });

  // Locks the role in as capabilities are added: every flag is false for a Viewer.
  it('gives a Viewer nothing at all', () => {
    const { level, ...flags } = resolveEditorCapabilities({ level: 'view', adderKey: ME });
    expect(level).toBe('view');
    expect(Object.values(flags)).not.toContain(true);
  });

  it('lets a Participant take part, and add once the room has handed over its adder key', () => {
    expect(resolveEditorCapabilities({ level: 'participate', adderKey: null })).toMatchObject({
      takePart: true,
      addContent: false,
    });
    expect(resolveEditorCapabilities({ level: 'participate', adderKey: ME }).addContent).toBe(true);
  });
});
