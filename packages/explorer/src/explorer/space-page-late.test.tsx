// A space's page loads apart from Home (./lazy-panes.ts SpacePage): what stands in while its code is on its way, that the
// tab under it is drawn once it lands, and that a load that fails says so instead of leaving the pane empty.
import { Component, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

type Page = { SpacePage: (props: { children: ReactNode }) => ReactNode };
let land: (page: Page) => void;
let fail: (error: Error) => void;

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    return this.state.failed ? <p>The page’s error card</p> : this.props.children;
  }
}

// The test setup has every section in already; a fresh copy of the module has none, as a first visit does.
async function open() {
  const { SpacePage } = await import('./lazy-panes');
  return render(
    <Boundary>
      <SpacePage space={{ team: null }} tab="dashboard">
        <p>The open tab</p>
      </SpacePage>
    </Boundary>,
  );
}

beforeEach(() => {
  vi.resetModules();
  const page = new Promise<Page>((resolve, reject) => {
    land = resolve;
    fail = reject;
  });
  vi.doMock('./space-tabs/SpacePage', () => page);
});

afterEach(() => {
  vi.doUnmock('./space-tabs/SpacePage');
  vi.restoreAllMocks();
});

it('keeps its head’s height over skeleton rows until its code lands, then draws the open tab', async () => {
  const { container } = await open();
  expect(container.querySelector('[data-space-head-placeholder]')).not.toBeNull();
  expect(screen.getByRole('status', { name: 'Loading' })).not.toBeNull();
  expect(screen.queryByText('The open tab')).toBeNull();
  await act(async () => land({ SpacePage: ({ children }) => <main>{children}</main> }));
  expect(await screen.findByText('The open tab')).not.toBeNull();
  expect(container.querySelector('[data-space-head-placeholder]')).toBeNull();
});

it('throws a failed load to the page’s error card', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await open();
  await act(async () => fail(new Error('offline')));
  expect(await screen.findByText('The page’s error card')).not.toBeNull();
});
