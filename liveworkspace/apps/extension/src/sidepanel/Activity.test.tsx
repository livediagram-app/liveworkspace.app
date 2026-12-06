import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RpcError } from '../shared/rpc';

const rpc = vi.hoisted(() => ({ history: vi.fn() }));
vi.mock('../ui/rpc', () => ({ rpc }));

import { Activity } from './Activity';

afterEach(cleanup);

describe('Activity', () => {
  it('says an item shared by a link keeps its activity for its owner and team', async () => {
    rpc.history.mockRejectedValueOnce(new RpcError('not_found', 'not_found', 404));
    render(<Activity itemId="x" updatedAt={1} />);
    expect(await screen.findByText(/shows to its owner and team/)).toBeTruthy();
  });

  it('names what went wrong and tries again', async () => {
    rpc.history
      .mockRejectedValueOnce(new RpcError('failed', 'Index 500', 500))
      .mockResolvedValueOnce([]);
    render(<Activity itemId="x" updatedAt={1} />);
    expect(await screen.findByText(/didn’t load \(Index 500\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Nothing has happened here lately.')).toBeTruthy();
  });
});
