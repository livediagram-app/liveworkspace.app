// @vitest-environment jsdom
// The one control for a link shown to copy (liveworkspace/docs/specs/022-interface-design/action-parity.md "A link
// shown to copy"): Copy Link inside the field, Copied for a moment and announced, the field selected with no clipboard,
// the glyph alone when compact, and a host that copies for itself.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COPY_LINK_FLASH_MS, CopyLinkField } from './CopyLinkField';

const URL_ = 'https://www.liveplanner.app/roadmap/p1/lpr_abc';
const writeText = vi.fn();

beforeEach(() => {
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('CopyLinkField', () => {
  it('shows the link read-only and copies it, saying Copied for a moment', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onCopied = vi.fn();
    render(
      <CopyLinkField
        value={URL_}
        linkLabel="Roadmap link"
        copiedMessage="Copied it"
        onCopied={onCopied}
      />,
    );
    const field = screen.getByLabelText<HTMLInputElement>('Roadmap link');
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe(URL_);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(URL_);
    expect(onCopied).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('Copied it');
    act(() => {
      vi.advanceTimersByTime(COPY_LINK_FLASH_MS);
    });
    expect(screen.getByRole('button', { name: 'Copy Link' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('selects the link to copy by hand when there is no clipboard', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    const onCopied = vi.fn();
    render(<CopyLinkField value={URL_} linkLabel="Roadmap link" onCopied={onCopied} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Roadmap link')));
    expect(onCopied).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull();
  });

  it('stacked, copies from a filled button under the field and turns green', async () => {
    render(<CopyLinkField value={URL_} linkLabel="Join link" stacked />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    const copied = await screen.findByRole('button', { name: 'Copied' });
    expect(copied.className).toContain('bg-emerald-700');
    expect(copied.className).toContain('w-full');
    expect(writeText).toHaveBeenCalledWith(URL_);
    expect(screen.getByRole('status').textContent).toBe('Link copied');
  });

  it('keeps the glyph alone when compact, named by its label', () => {
    render(
      <CopyLinkField
        value={URL_}
        linkLabel="Viewer pass link"
        compact
        copyLabel="Copy Viewer pass link"
      />,
    );
    const button = screen.getByRole('button', { name: 'Copy Viewer pass link' });
    expect(button.textContent).toBe('');
  });

  it('lets a host copy for itself and say when it shows Copied', () => {
    const onCopy = vi.fn();
    const { rerender } = render(
      <CopyLinkField value={URL_} linkLabel="Team link" copied={false} onCopy={onCopy} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
    rerender(<CopyLinkField value={URL_} linkLabel="Team link" copied onCopy={onCopy} />);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    // The host says so itself.
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('does nothing while disabled', () => {
    render(<CopyLinkField value={URL_} linkLabel="Pre-filled link" disabled />);
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Copy Link' });
    expect(button.disabled).toBe(true);
  });
});
