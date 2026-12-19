// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import {
  configureWorkbench,
  resetWorkbenchForTests,
  type WorkbenchTrack,
} from '@liveworkspace/workbench/bindings';
import { testBindings } from '@liveworkspace/workbench/lib/testing/bindings';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AutomationsHelp } from './AutomationsHelp';

// The Help sends one `UI·Opened·<help id>` through the editor's telemetry, as the app's own help links do
// (@liveworkspace/ui/help-opened, bound by configureWorkbench).
describe('AutomationsHelp', () => {
  afterEach(() => resetWorkbenchForTests());

  it('sends one UI·Opened with the Automations article’s id when opened', () => {
    const track = vi.fn<WorkbenchTrack>();
    configureWorkbench(testBindings({ track }));
    render(<AutomationsHelp section="values" />);
    fireEvent.click(screen.getByRole('link', { name: 'Learn about Insert a Value' }));
    expect(track.mock.calls).toEqual([['UI', 'Opened', 'automations']]);
  });
});
