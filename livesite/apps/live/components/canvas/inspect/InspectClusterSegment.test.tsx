// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClusterToolButton } from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { inspectClusterTool } from './InspectClusterSegment';

// docs/specs/007-editor/wireframe-pages.md "Inspect": the corner tool's button turns Inspect on and off, pinned by default.
afterEach(cleanup);

describe('the Inspect button', () => {
  it('toggles Inspect and shows whether it is on', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <ClusterToolButton tool={inspectClusterTool({ active: false, onToggle })} />,
    );
    const button = screen.getByRole('button', { name: 'Inspect' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledOnce();
    rerender(<ClusterToolButton tool={inspectClusterTool({ active: true, onToggle })} />);
    expect(screen.getByRole('button', { name: 'Inspect' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(inspectClusterTool({ active: false, onToggle }).pinnedByDefault ?? true).toBe(true);
  });
});
