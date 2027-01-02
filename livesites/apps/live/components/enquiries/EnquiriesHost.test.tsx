// @vitest-environment jsdom
// docs/specs/040-publishing/enquiries.md: an email's link opens the window once, and only for who may read it.
import { act, cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bindPublishSite, resetPublishStore } from '../publish/publish-store';
import { rulesWorld } from '../shortcuts/shortcut-testing';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./EnquiriesWindow', () => ({
  EnquiriesWindow: ({ start }: { start: object }) => <p>{`open ${JSON.stringify(start)}`}</p>,
}));
const { EnquiriesHost } = await import('./EnquiriesHost');
const { useEnquiriesToolsItem } = await import('./use-enquiries-tool');

function Tool() {
  const item = useEnquiriesToolsItem();
  return item ? <button onClick={() => item.onSelect(null)}>{item.label}</button> : null;
}
const both = (
  <>
    <Tool />
    <EnquiriesHost />
  </>
);
beforeEach(() => {
  resetPublishStore();
  window.history.replaceState(null, '', '/site/a?enquiries=unsent&t=1#x');
});
afterEach(cleanup);

it('opens on what wasn’t sent, and drops the ask so a refresh doesn’t open it again', async () => {
  const world = rulesWorld();
  bindPublishSite(world.access.scope.itemId, { ownerId: 'user_1', shareCode: null });
  render(<>{world.wrap(both)}</>);
  await act(async () => {});
  expect(await screen.findByText('open {"filter":"unsent"}')).toBeTruthy();
  expect(window.location.search + window.location.hash).toBe('?t=1#x');
  expect(screen.getByRole('button', { name: 'Enquiries…' })).toBeTruthy();
});

it('stays open when React mounts the editor’s effects twice, as it does in development', async () => {
  const world = rulesWorld();
  bindPublishSite(world.access.scope.itemId, { ownerId: 'user_1', shareCode: null });
  render(<StrictMode>{world.wrap(both)}</StrictMode>);
  await act(async () => {});
  expect(await screen.findByText('open {"filter":"unsent"}')).toBeTruthy();
});

it('draws nothing, and offers no row in Tools, for anyone else', async () => {
  bindPublishSite('site-1', { ownerId: 'user_1', shareCode: 'code' });
  render(both);
  await act(async () => {});
  expect(document.body.textContent).toBe('');
});
