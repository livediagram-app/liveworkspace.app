import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileRefused } from '@liveworkspace/files/client';
import { Dialog } from '@liveworkspace/ui';
import { FileViewer } from './FileViewer';
import { LazyFileViewer } from './index';
import { FILES, allActions, fakeClient, fileOf, openViewer, windowOf } from './test/kit';

// liveworkspace/docs/specs/006-media/file-viewer.md: the bars, the menu, Details, view only, moving, closing, the cards.

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const viewer = (name: string) => screen.findByRole('dialog', { name });
const key = (k: string, on: Element | Document = document) => fireEvent.keyDown(on, { key: k });
const menu = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'More for This File' }));
  return screen.findByRole('menu');
};
const menuWords = async () =>
  within(await menu())
    .getAllByRole('menuitem')
    .map((item) => item.textContent);
const bar = () =>
  within(screen.getByRole('group', { name: 'File actions' }))
    .getAllByRole('button')
    .map((b) => b.textContent);
const shown = async (name: string) => {
  const img = await screen.findByRole('img', { name });
  Object.defineProperties(img, {
    naturalWidth: { value: 4000 },
    naturalHeight: { value: 3000 },
  });
  fireEvent.load(img);
  return img;
};

describe('what it shows', () => {
  it('names the file and its place, and announces each move', async () => {
    openViewer('roof');
    await viewer('Roof.jpg');
    expect(screen.getByRole('heading', { name: 'Roof.jpg' })).toBeTruthy();
    expect(screen.getByText('2 of 7')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next File' }));
    await viewer('Ridge.jpg');
    expect(screen.getByText('Ridge.jpg, 3 of 7').getAttribute('aria-live')).toBe('polite');
  });

  it('calls an image’s download Export, and lists the menu in its order', async () => {
    const { client, actions } = openViewer('roof');
    fireEvent.click(await screen.findByRole('button', { name: 'Export' }));
    expect(client.download).toHaveBeenCalledWith('roof', undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(actions.onShare).toHaveBeenCalledWith(FILES[1]);
    expect(await menuWords()).toEqual([
      'Rename',
      'Change Folder',
      'Copy Link',
      'Open in New Tab',
      'Details',
      'Delete File',
    ]);
    for (const [word, act] of [
      ['Rename', actions.onRename],
      ['Change Folder', actions.onMove],
      ['Copy Link', actions.onCopyLink],
      ['Open in New Tab', actions.onOpenInNewTab],
      ['Delete File', actions.onDelete],
    ] as const) {
      if (!screen.queryByRole('menu')) await menu();
      fireEvent.click(screen.getByRole('menuitem', { name: word }));
      expect(act).toHaveBeenCalledWith(FILES[1]);
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    }
  });

  it('draws nothing the host hands no action for', async () => {
    openViewer('model', { actions: {} });
    await viewer('Model.skp');
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    expect(await menuWords()).toEqual(['Details']);
  });

  it('never offers a change to a file only to view, whatever is handed in', async () => {
    const files = FILES.map((f) => ({ ...f, access: 'view' as const }));
    openViewer('roof', { files });
    expect(await screen.findByText('View Only')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy();
    expect(await menuWords()).toEqual(['Copy Link', 'Open in New Tab', 'Details']);
  });

  it('opens Details beside the stage, and closes it', async () => {
    openViewer('roof');
    fireEvent.click(within(await menu()).getByRole('menuitem', { name: 'Details' }));
    const details = await screen.findByRole('complementary', { name: 'Details' });
    expect(within(details).getByText('4000 × 3000')).toBeTruthy();
    expect(within(details).getByText('Everyone in Harbour')).toBeTruthy();
    fireEvent.click(within(details).getByRole('button', { name: 'Close Details' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
  });

  it('keeps Details open on a very wide window, and out of the menu', async () => {
    windowOf(2560);
    openViewer('model');
    expect(await screen.findByRole('complementary', { name: 'Details' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close Details' })).toBeNull();
    expect(await menuWords()).not.toContain('Details');
  });

  it('has no menu, place or arrows with nothing to put in them', async () => {
    windowOf(2560);
    openViewer('m', { files: [fileOf('m', 'Model.skp')], actions: {} });
    await viewer('Model.skp');
    expect(screen.queryByRole('button', { name: 'More for This File' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next File' })).toBeNull();
    expect(screen.queryByText('1 of 1')).toBeNull();
  });
});

describe('on a phone', () => {
  it('has a bottom bar for an image, and a strip of the files', async () => {
    windowOf(390, true);
    const { moved } = openViewer('roof');
    await viewer('Roof.jpg');
    expect(bar()).toEqual(['Share', 'Export', 'Details', 'Delete']);
    expect(screen.queryByRole('button', { name: 'Next File' })).toBeNull();
    const strip = screen.getByRole('navigation', { name: 'Files' });
    expect(
      within(strip).getByRole('button', { name: 'Open Roof.jpg' }).getAttribute('aria-current'),
    ).toBe('true');
    fireEvent.click(within(strip).getByRole('button', { name: 'Open Model.skp' }));
    expect(moved).toHaveBeenCalledWith('model');
    await viewer('Model.skp');
    expect(bar()).toEqual(['Share', 'Details', 'Move', 'Delete']);
  });

  it('says View only before the place, and keeps Export and Details', async () => {
    windowOf(390, true);
    openViewer('roof', { files: FILES.map((f) => ({ ...f, access: 'view' as const })) });
    expect(await screen.findByText(/View only/)).toBeTruthy();
    expect(bar()).toEqual(['Export', 'Details']);
  });

  it('opens Details as a sheet, the rest out of reach, and gives focus back', async () => {
    windowOf(390, true);
    openViewer('call');
    await viewer('Client Call.m4a');
    const open = screen.getByRole('button', { name: 'Details' });
    open.focus();
    fireEvent.click(open);
    const sheet = await screen.findByRole('dialog', { name: 'Details' });
    expect(document.activeElement).toBe(sheet);
    expect(open.closest('[inert]')).toBeTruthy();
    fireEvent.click(document.querySelector('[data-sheet-scrim]')!);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Details' })).toBeNull());
    expect(open.closest('[inert]')).toBeNull();
    expect(document.activeElement).toBe(open);
  });

  it('moves with a swipe over a card, not over a slider', async () => {
    windowOf(390, true);
    openViewer('model');
    await viewer('Model.skp');
    const stage = document.querySelector('[data-file-stage]')!;
    const swipe = (from: number, to: number, on: Element = stage) => {
      fireEvent.touchStart(on, { touches: [{ clientX: from, clientY: 10 }] });
      fireEvent.touchEnd(on, { changedTouches: [{ clientX: to, clientY: 12 }] });
    };
    swipe(200, 190);
    expect(screen.getByRole('dialog', { name: 'Model.skp' })).toBeTruthy();
    swipe(50, 250);
    await viewer('damp.json');
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    await viewer('Client Call.m4a');
    swipe(250, 50, screen.getByRole('slider', { name: 'Position' }));
    expect(screen.getByRole('dialog', { name: 'Client Call.m4a' })).toBeTruthy();
    swipe(250, 50);
    await viewer('damp.json');
  });
});

describe('moving and closing', () => {
  it('moves with the arrow keys and Home and End, and never past the ends', async () => {
    const { moved } = openViewer('roof');
    await viewer('Roof.jpg');
    key('ArrowLeft');
    key('Home');
    await viewer('Contract.pdf');
    expect(screen.queryByRole('button', { name: 'Previous File' })).toBeNull();
    key('ArrowLeft');
    expect(moved).toHaveBeenCalledTimes(1);
  });

  it('closes the top layer alone with Escape', async () => {
    const { onClose } = openViewer('roof');
    await menu();
    key('Escape');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    fireEvent.click(within(await menu()).getByRole('menuitem', { name: 'Details' }));
    await screen.findByRole('complementary');
    key('Escape');
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes the menu at a press outside it, and by its own button', async () => {
    openViewer('roof');
    await menu();
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Roof.jpg' }));
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    await menu();
    const more = screen.getByRole('button', { name: 'More for This File' });
    fireEvent.pointerDown(more);
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.click(more);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('leaves its keys to a dialog the host opens over it', async () => {
    const closeShare = vi.fn();
    const props = {
      files: FILES,
      openId: 'roof',
      client: fakeClient(),
      actions: allActions(),
      onMove: vi.fn(),
      onClose: vi.fn(),
    };
    const { rerender } = render(<FileViewer {...props} />);
    await viewer('Roof.jpg');
    rerender(
      <>
        <FileViewer {...props} />
        <Dialog open onClose={closeShare} ariaLabel="Share">
          <input aria-label="Name" />
        </Dialog>
      </>,
    );
    await screen.findByRole('dialog', { name: 'Share' });
    key('ArrowRight');
    key('f');
    fireEvent.keyDown(document, { key: 'f', ctrlKey: true });
    key('Escape');
    expect(props.onMove).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(closeShare).toHaveBeenCalledTimes(1));
  });

  it('closes when the file shown leaves the list, and waits for one not in it yet', async () => {
    const { onClose, withFiles } = openViewer('roof', { files: [] });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    withFiles(FILES);
    await viewer('Roof.jpg');
    withFiles(FILES.filter((f) => f.id !== 'roof'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('closes with the browser’s Back where the host asks for it', async () => {
    windowOf(390, true);
    const { onClose } = openViewer('model', { backCloses: true });
    await viewer('Model.skp');
    act(() => {
      window.history.replaceState(null, '');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});

describe('an image', () => {
  it('zooms with its buttons and keys, and starts at fit for the next', async () => {
    openViewer('roof');
    await shown('Roof.jpg');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    expect(await screen.findByText('150%')).toBeTruthy();
    key('+');
    key('=');
    key('-');
    expect(await screen.findByText('225%')).toBeTruthy();
    key('0');
    expect(await screen.findByText('100%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom In' }));
    key('ArrowRight');
    await viewer('Ridge.jpg');
    expect(await screen.findByText('100%')).toBeTruthy();
  });

  it('loads the images either side once it is there', async () => {
    const { client } = openViewer('roof');
    await shown('Roof.jpg');
    await waitFor(() => expect(client.address).toHaveBeenCalledWith('ridge', undefined));
    expect(client.address.mock.calls.some(([id]) => id === 'pdf')).toBe(false);
  });

  it('asks for another address once, then says it can’t be shown', async () => {
    const { client } = openViewer('roof');
    fireEvent.error(await screen.findByRole('img', { name: 'Roof.jpg' }));
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Roof.jpg' }).getAttribute('src')).toBe(
        '/bytes/roof/2',
      ),
    );
    expect(client.address).toHaveBeenLastCalledWith('roof', undefined, true);
    fireEvent.error(screen.getByRole('img', { name: 'Roof.jpg' }));
    expect(await screen.findByRole('heading', { name: 'This Image Can’t Be Shown' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zoom In' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Export' })).toHaveLength(2);
  });
});

describe('a card', () => {
  it('offers a file with no preview to download, and says when that doesn’t start', async () => {
    const client = fakeClient();
    client.download.mockRejectedValueOnce(new FileRefused(0, 'offline'));
    openViewer('model', { client });
    await viewer('Model.skp');
    expect(screen.getByText(/SKP file · 2 KB\. This type has no preview/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Download' })[1]!);
    expect((await screen.findAllByText(/The download didn’t start/)).length).toBe(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Download' })[0]!);
    await waitFor(() => expect(document.querySelector('[data-file-notice]')).toBeNull());
  });

  it('tries again when nothing answered', async () => {
    const client = fakeClient();
    client.address.mockRejectedValueOnce(new FileRefused(0, 'offline'));
    openViewer('roof', { client });
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    await shown('Roof.jpg');
    expect(screen.queryByRole('button', { name: 'Try Again' })).toBeNull();
  });

  it('offers nothing of a file that is gone', async () => {
    const client = fakeClient();
    client.address.mockRejectedValue(new FileRefused(404, 'not_found'));
    openViewer('roof', { client });
    expect(
      await screen.findByRole('heading', { name: 'This File Isn’t Here Anymore' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Export' })).toBeNull();
  });
});

describe('the lazy entry', () => {
  it('draws the viewer once its code is in, in StrictMode too', async () => {
    render(
      <StrictMode>
        <LazyFileViewer
          files={FILES}
          openId="model"
          client={fakeClient()}
          actions={{}}
          onMove={() => {}}
          onClose={() => {}}
        />
      </StrictMode>,
    );
    expect(await viewer('Model.skp')).toBeTruthy();
  });
});
