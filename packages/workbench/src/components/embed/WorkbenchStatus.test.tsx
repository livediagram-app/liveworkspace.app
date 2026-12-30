// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createWorkbenchStatus, WORKSPACE_STATUS_COPY } from './WorkbenchStatus';

// The status screens (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md "Presentation and UX").
const WorkbenchStatus = createWorkbenchStatus<'item' | 'workspace'>({
  itemScope: 'item',
  copy: {
    item: {
      opening: 'Opening your item…',
      refusedHeading: 'Open this item from your workbench',
      refusedBody: 'This link works once.',
    },
    workspace: WORKSPACE_STATUS_COPY,
  },
  LoadErrorCard: ({ embed, ownerId }) => <p>{`load error ${embed} ${ownerId}`}</p>,
});

afterEach(cleanup);

describe('createWorkbenchStatus', () => {
  it('says what is opening, in the scope’s words', () => {
    render(<WorkbenchStatus phase={{ phase: 'reading' }} />);
    expect(screen.getByRole('status').textContent).toBe('Opening your item…');
    cleanup();
    render(<WorkbenchStatus phase={{ phase: 'binding' }} scope="workspace" />);
    expect(screen.getByRole('status').textContent).toBe('Opening your workspace…');
  });

  it('heads a refused link and a frame that is not the workbench’s', () => {
    render(<WorkbenchStatus phase={{ phase: 'refused' }} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Open this item from your workbench',
    );
    cleanup();
    render(<WorkbenchStatus phase={{ phase: 'unbound', origin: 'https://host.example' }} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'This view opens only inside https://host.example.',
    );
  });

  it('shows the editor’s load error when the redemption fails', () => {
    render(<WorkbenchStatus phase={{ phase: 'failed' }} />);
    expect(screen.getByText('load error true null')).toBeTruthy();
  });
});
