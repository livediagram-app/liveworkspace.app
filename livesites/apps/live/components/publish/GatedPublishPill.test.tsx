// @vitest-environment jsdom
// Publish on a site that cannot publish yet (docs/specs/040-publishing/publishing.md "Who may publish"): kept Offline, its
// Editor still finds Publish in its place, and a press opens the shared gate (Sync This Site, or Sign In to Continue)
// through the workbench's tool gate rather than the Publish sheet.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  usePublishToolGate,
  type ToolGate,
} from '@liveworkspace/workbench/components/chrome/tools-door';
import { GatedPublishPill } from './PublishPill';

afterEach(cleanup);

function WithGate({ gate }: { gate: ToolGate }) {
  usePublishToolGate(gate);
  return <GatedPublishPill />;
}

describe('GatedPublishPill', () => {
  it('draws nothing while no gate is offered', () => {
    render(<GatedPublishPill />);
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it("shows Publish and opens the item's gate for Publish when pressed", () => {
    const open = vi.fn();
    render(<WithGate gate={{ badges: ['Sync Site'], open }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(open).toHaveBeenCalledWith('publish');
  });
});
