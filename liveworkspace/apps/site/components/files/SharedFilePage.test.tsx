// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FileViewerProps } from '@liveworkspace/file-viewer';
import { IndexError, type Item } from '@liveworkspace/index-client';

const resolveShare = vi.fn();
vi.mock('@liveworkspace/index-client', async (real) => ({
  ...(await real<object>()),
  createIndexClient: () => ({ resolveShare }),
}));
vi.mock('../Header', () => ({ Header: () => null }));
vi.mock('../Footer', () => ({ Footer: () => null }));
let viewer: FileViewerProps | null = null;
vi.mock('@liveworkspace/file-viewer', () => ({
  LazyFileViewer: (props: FileViewerProps) => {
    viewer = props;
    return <div data-testid="viewer" />;
  },
}));
const { SharedFilePage } = await import('./SharedFilePage');

const item = {
  id: 'f1',
  kind: 'file',
  app: 'liveworkspace',
  title: 'Plan.pdf',
  createdAt: 5,
  summary: { file: { size: 9, group: 'pdf' } },
} as unknown as Item;
const refused = (status: number, code: string) => new IndexError(status, code);

beforeEach(() => {
  resolveShare.mockReset();
  localStorage.clear();
  viewer = null;
  window.history.replaceState(null, '', '/file/share/xyz');
});

describe('a file shared by link', () => {
  it('opens for whoever has the link, with nothing but looking and copying', async () => {
    resolveShare.mockResolvedValue({ item, level: 'view' });
    render(<SharedFilePage />);
    await screen.findByTestId('viewer');
    expect(resolveShare).toHaveBeenCalledWith('xyz', null);
    expect(viewer!.files).toMatchObject([{ id: 'f1', access: 'view', share: { code: 'xyz' } }]);
    expect(Object.keys(viewer!.actions)).toEqual(['onCopyLink']);
    await waitFor(() => expect(document.title).toContain('Plan.pdf'));
  });

  it('asks for the password, says when it is wrong, and keeps the right one', async () => {
    resolveShare.mockImplementation(async (_: string, password: string | null) => {
      if (password === 'right') return { item, level: 'edit' };
      throw refused(401, password ? 'password_invalid' : 'password_required');
    });
    const { unmount } = render(<SharedFilePage />);
    const field = await screen.findByLabelText(/password/i, { selector: 'input' });
    const type = (value: string) => {
      fireEvent.change(field, { target: { value } });
      fireEvent.submit(field.closest('form')!);
    };
    type('wrong');
    await waitFor(() => expect(resolveShare).toHaveBeenCalledWith('xyz', 'wrong'));
    expect(screen.queryByTestId('viewer')).toBeNull();
    type('right');
    await screen.findByTestId('viewer');
    expect(viewer!.files[0]).toMatchObject({ access: 'edit', share: { password: 'right' } });
    unmount();
    resolveShare.mockClear();
    render(<SharedFilePage />);
    await screen.findByTestId('viewer');
    expect(resolveShare).toHaveBeenCalledWith('xyz', 'right');
  });

  it('asks for the new password, without calling it a mistake, when the remembered one was changed', async () => {
    localStorage.setItem('liveworkspace:share-password:xyz', 'old');
    resolveShare.mockRejectedValue(refused(401, 'password_invalid'));
    render(<SharedFilePage />);
    expect(await screen.findByText(/password for this file was changed/)).toBeTruthy();
    expect(resolveShare).toHaveBeenCalledWith('xyz', 'old');
    expect(screen.queryByText(/didn.t match/)).toBeNull();
    expect(localStorage.getItem('liveworkspace:share-password:xyz')).toBeNull();
  });

  it('sends a link for signed in people only to sign in', async () => {
    resolveShare.mockRejectedValue(refused(401, 'sign_in_required'));
    render(<SharedFilePage />);
    expect(await screen.findByRole('link', { name: 'Sign In' })).toBeTruthy();
  });

  it.each([
    ['a link that is off', () => resolveShare.mockRejectedValue(refused(404, 'not_found'))],
    [
      'a link to an app’s item',
      () => resolveShare.mockResolvedValue({ item: { ...item, kind: 'plan' }, level: 'view' }),
    ],
  ])('says File Not Found for %s', async (_, set) => {
    set();
    render(<SharedFilePage />);
    expect(await screen.findByRole('heading', { name: 'File Not Found' })).toBeTruthy();
  });

  it('says File Not Found with no code to ask for', async () => {
    window.history.replaceState(null, '', '/file/share');
    render(<SharedFilePage />);
    expect(await screen.findByRole('heading', { name: 'File Not Found' })).toBeTruthy();
    expect(resolveShare).not.toHaveBeenCalled();
  });

  it('tries again after the connection fails, or too many tries', async () => {
    resolveShare.mockRejectedValueOnce(refused(429, 'rate_limited'));
    render(<SharedFilePage />);
    await screen.findByRole('heading', { name: 'Try Again Shortly' });
    resolveShare.mockRejectedValueOnce(new TypeError('offline'));
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await screen.findByRole('heading', { name: 'Couldn’t Open the File' });
    resolveShare.mockResolvedValue({ item, level: 'view' });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Try Again' })));
    await screen.findByTestId('viewer');
  });
});
