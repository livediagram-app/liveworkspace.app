// @vitest-environment jsdom
// livediagram's corner as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons are
// tools"; Work Tracker 1845): Tidy Up and Layers are Tools items, pinned by default in Diagram mode so the corner looks
// as it did; Timer, Vote and Poll are pinned by default in Workshop and wait in Tools in Diagram; each mode keeps its
// own pins, and the new defaults never wipe a stored one.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PinnedToolsStrip } from '@liveworkspace/workbench/components/chrome/PinnedToolsStrip';
import {
  __resetPinnedToolsHost,
  usePublishPinnedTools,
} from '@liveworkspace/workbench/components/chrome/pinned-tools-host';
import {
  __resetToolsBarStore,
  usePublishToolsMode,
} from '@liveworkspace/workbench/components/chrome/tools-bar-store';
import {
  ClusterToolButton,
  usePublishClusterTools,
} from '@liveworkspace/workbench/components/chrome/cluster-tools';
import { collaborateClusterTool } from '@liveworkspace/workbench/components/canvas/CollaborateClusterButton';
import { sessionStripTools, usePublishSessionTools } from './SessionClusterStrip';
import { layersClusterTool, tidyUpClusterTool } from './corner-tools';
import { tidyUpOffered } from './tidy-up-actions';

afterEach(() => {
  cleanup();
  __resetToolsBarStore();
  __resetPinnedToolsHost();
});

type Prefs = { pinnedTools?: unknown };
let stored: Prefs = {};
const panel = { open: false, onToggle: () => {} };

// The corner as CanvasCornerCluster builds it, for one mode: the session tools, Collaborate, Tidy Up and Layers.
function Corner({
  mode,
  threads = false,
}: {
  mode: 'diagram' | 'workshop' | 'draw';
  threads?: boolean;
}) {
  usePublishPinnedTools({
    pins: stored.pinnedTools,
    read: () => stored,
    write: (p) => (stored = p),
    ownerId: 'u',
  });
  usePublishToolsMode(mode);
  const strip = sessionStripTools(mode);
  usePublishSessionTools(
    strip
      ? {
          timer: null,
          voteRunning: false,
          pollRunning: false,
          canStart: true,
          pinnedByDefault: strip.pinned,
          open: null,
          onToggle: () => {},
        }
      : null,
  );
  usePublishClusterTools('corner-tools', [
    threads && collaborateClusterTool({ openCount: 1, ...panel }),
    tidyUpOffered({ actions: {} as never, editorMode: mode, zenMode: false }) &&
      tidyUpClusterTool(panel),
    layersClusterTool(panel),
  ]);
  return <PinnedToolsStrip />;
}

const bar = () =>
  [...document.querySelectorAll('[data-pinned-tool]')].map((n) =>
    n.getAttribute('data-pinned-tool'),
  );

describe('the corner’s default pins per mode', () => {
  it('pins Tidy Up and Layers in Diagram, the session tools waiting in Tools', () => {
    stored = {};
    render(<Corner mode="diagram" />);
    expect(bar()).toEqual(['tidy-up', 'layers']);
    expect(screen.getByRole('button', { name: 'Tidy' }).getAttribute('data-tour-id')).toBe(
      'tidy-up',
    );
    expect(screen.getByRole('button', { name: 'Open Layers' })).toBeTruthy();
  });

  it('pins Timer, Vote and Poll in Workshop, then Collaborate and Layers, and no Tidy Up', () => {
    stored = {};
    render(<Corner mode="workshop" threads />);
    expect(bar()).toEqual([
      'session-timer',
      'session-vote',
      'session-poll',
      'collaborate',
      'layers',
    ]);
  });

  it('pins Layers alone in Draw', () => {
    stored = {};
    render(<Corner mode="draw" />);
    expect(bar()).toEqual(['layers']);
  });

  it('keeps a stored pin and unpin when the new defaults arrive', () => {
    stored = { pinnedTools: { diagram: { on: ['session-vote'], off: ['layers'] } } };
    render(<Corner mode="diagram" />);
    expect(bar()).toEqual(['tidy-up', 'session-vote']);
  });
});

describe('the corner tools’ buttons', () => {
  it('open Tidy Up and Layers from their own buttons', () => {
    const tidy = vi.fn();
    const layers = vi.fn();
    render(
      <>
        <ClusterToolButton tool={tidyUpClusterTool({ open: false, onToggle: tidy })} />
        <ClusterToolButton tool={layersClusterTool({ open: true, onToggle: layers })} />
      </>,
    );
    const tidyButton = screen.getByRole('button', { name: 'Tidy' });
    fireEvent.click(tidyButton);
    expect(tidy).toHaveBeenCalledWith(tidyButton);
    const layersButton = screen.getByRole('button', { name: 'Open Layers' });
    expect(layersButton.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(layersButton);
    expect(layers).toHaveBeenCalledWith(layersButton);
  });

  it('name Tidy Up and Layers in Tools', () => {
    expect(tidyUpClusterTool(panel)).toMatchObject({ label: 'Tidy Up', shortLabel: 'Tidy' });
    expect(layersClusterTool(panel)).toMatchObject({ label: 'Layers' });
  });
});
