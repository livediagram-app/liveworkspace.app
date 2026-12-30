import { describe, expect, it } from 'vitest';
import { isWorkspaceFramePath, WORKSPACE_FRAME_PAGE } from './workbench-frame-path';

describe('isWorkspaceFramePath', () => {
  it.each([
    '/embed/workbench/explorer/folder/f1',
    '/embed/workbench/explorer/recent',
    '/embed/workbench/explorer/',
    '/embed/workbench/document/doc-1',
    '/embed/workbench/document',
  ])('serves %s from the frame page', (path) => {
    expect(isWorkspaceFramePath(path)).toBe(true);
  });

  it.each([WORKSPACE_FRAME_PAGE, '/embed/workbench', '/embed', '/explorer/recent', '/document/d1'])(
    'leaves %s to its own file',
    (path) => {
      expect(isWorkspaceFramePath(path)).toBe(false);
    },
  );

  it('serves the item pages of the noun it is told', () => {
    expect(isWorkspaceFramePath('/embed/workbench/design', 'design')).toBe(true);
    expect(isWorkspaceFramePath('/embed/workbench/design/d1', 'design')).toBe(true);
    expect(isWorkspaceFramePath('/embed/workbench/document/d1', 'design')).toBe(false);
  });
});
