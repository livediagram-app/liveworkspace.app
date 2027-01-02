import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileRefused } from '@liveworkspace/files/client';
import { fakeClient, fileOf, openViewer, windowOf } from '../test/kit';
import { TEXT_BYTES } from './TextView';

// liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens", "Find", "Safety".

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const open = (name: string, text: string, cut = false, client = fakeClient({ t: { text, cut } })) =>
  openViewer('t', { client, files: [fileOf('t', name, { group: 'text' })] });
const page = () => screen.findByRole('region', { name: /^Text of/ });

describe('text', () => {
  it('shows an HTML file as its source, and runs nothing of it', async () => {
    const hostile =
      '<script>window.ran = 1</script>\n<img src=x onerror="window.ran = 1">\n<b>"</b><iframe src="javascript:window.ran=1">';
    const { client } = open('page.html', hostile);
    const shown = await page();
    for (const line of hostile.split('\n')) expect(shown.textContent).toContain(line);
    expect(shown.querySelector('script, img, iframe, b')).toBeNull();
    expect('ran' in window).toBe(false);
    expect(client.text).toHaveBeenCalledWith('t', TEXT_BYTES, expect.anything());
  });

  it('numbers its lines and colours code', async () => {
    open('a.json', '{\r\n  "ok": true\r\n}');
    const shown = await page();
    expect(shown.textContent).toBe('1{2  "ok": true3}');
    expect(screen.getByText('"ok"').className).toContain('sky');
    expect(screen.getByText('true').className).toContain('violet');
  });

  it('wraps its lines until told not to', async () => {
    open('a.txt', 'hello');
    await page();
    const wrap = screen.getByRole('button', { name: 'Wrap Lines' });
    expect(wrap.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(wrap);
    await waitFor(() => expect(wrap.getAttribute('aria-pressed')).toBe('false'));
    expect(screen.getByText('hello').className).toMatch(/whitespace-pre$/);
  });

  it('copies it all, and says when it can’t', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    open('a.txt', 'one\ntwo');
    await page();
    fireEvent.click(screen.getByRole('button', { name: 'Copy All' }));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('one\ntwo');
    writeText.mockRejectedValueOnce(new Error('blocked'));
    fireEvent.click(screen.getByRole('button', { name: 'Copied' }));
    expect(await screen.findByText('The text couldn’t be copied')).toBeTruthy();
  });

  it('says a cut file is cut, and offers the whole', async () => {
    const { client } = open('a.log', 'one', true);
    expect(await screen.findByText(/Only the first 1 MB is shown/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Download' })[1]!);
    expect(client.download).toHaveBeenCalled();
  });

  it('keeps only the rows near the screen in the page', async () => {
    open('a.log', 'a line\n'.repeat(50_000));
    await page();
    expect(screen.getAllByText('a line').length).toBeLessThan(400);
  });

  it('finds words, moves between them, and puts Find away with Escape', async () => {
    const { onClose } = open('a.txt', 'Damp wall\ndamp floor\ndry');
    await page();
    fireEvent.keyDown(document, { key: 'f', ctrlKey: true });
    const field = await screen.findByRole('textbox', { name: 'Find in This File' });
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: 'DAMP' } });
    expect((await screen.findAllByText('1 of 2')).length).toBeGreaterThan(0);
    expect(document.querySelectorAll('mark')).toHaveLength(2);
    fireEvent.keyDown(field, { key: 'Enter' });
    await screen.findAllByText('2 of 2');
    expect(document.querySelector('mark[data-now]')!.textContent).toBe('damp');
    fireEvent.click(screen.getByRole('button', { name: 'Next Match' }));
    await screen.findAllByText('1 of 2');
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    await screen.findAllByText('2 of 2');
    fireEvent.change(field, { target: { value: 'nothing' } });
    await screen.findAllByText('No matches');
    fireEvent.keyDown(field, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('search')).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('finds a match far down the file', async () => {
    open('a.log', `${'plain\n'.repeat(5_000)}the one\n`);
    await page();
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'the one' } });
    expect((await screen.findByText('the one')).tagName).toBe('MARK');
  });

  it('scrolls with the keys', async () => {
    open('a.txt', 'a\nb');
    const shown = await page();
    fireEvent.keyDown(document, { key: 'ArrowDown' });
    expect(shown.scrollTop).toBe(60);
    fireEvent.keyDown(document, { key: 'Home' });
    expect(shown.scrollTop).toBe(0);
    fireEvent.keyDown(document, { key: 'PageDown' });
    expect(shown.scrollTop).toBeGreaterThan(60);
  });

  it('asks once more at a fresh address, then says why it isn’t shown', async () => {
    const client = fakeClient({ t: { text: 'back' } });
    client.text.mockRejectedValueOnce(new FileRefused(404, 'x'));
    open('a.txt', '', false, client);
    expect(await screen.findByText('back')).toBeTruthy();
    expect(client.address).toHaveBeenCalledWith('t', undefined, true);
  });

  it('says nothing answered', async () => {
    const client = fakeClient();
    client.text.mockRejectedValue(new FileRefused(0, 'offline'));
    open('a.txt', '', false, client);
    expect(await screen.findByRole('button', { name: 'Try Again' })).toBeTruthy();
  });

  it('puts Find and Copy All in the phone’s bar', async () => {
    windowOf(390, true);
    open('a.txt', 'hi');
    await page();
    const bar = screen.getByRole('group', { name: 'File actions' });
    await waitFor(() =>
      expect([...bar.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
        'Find',
        'Copy All',
        'Share',
        'Download',
      ]),
    );
  });
});
