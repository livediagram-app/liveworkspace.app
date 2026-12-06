// What the overlay shows for one OverlayCommand, start to finish: the command bar; Capture's picker, markup and
// save tray; the clip and Make a Card sheet; the toast after a save. One at a time, then it takes itself away.
import { useEffect, useMemo, useState } from 'react';
import type { OverlayCommand } from '../../shared/overlay';
import type { Place, SendResult } from '../../shared/places';
import { RpcError } from '../../shared/rpc';
import { readSettings } from '../../shared/settings';
import type { Appearance, ItemView } from '../../shared/types';
import { rpc } from '../../ui/rpc';
import { appearanceOf } from '../../ui/theme';
import { CaptureTray } from './CaptureTray';
import { copyText } from '../../ui/clipboard';
import { CommandBar } from './CommandBar';
import { cropShot, type Rect } from './crop';
import { insertLink, restoreTarget, type Target } from './insert-link';
import { pageContext } from './page';
import { Picker } from './Picker';
import { SaveSheet } from './SaveSheet';
import { Toast, type ToastData } from './Toast';

type View =
  | { v: 'command' }
  | { v: 'pick' }
  | { v: 'shooting' }
  | { v: 'edit'; base: HTMLCanvasElement; area: Rect }
  | { v: 'sheet'; mode: 'clip' | 'card'; quote: string | null }
  | { v: 'toast'; toast: ToastData }
  | { v: 'none' };

type Props = {
  command: OverlayCommand;
  target: Target | null;
  before: HTMLElement | null;
  selection: string;
  onHidden: (on: boolean) => void;
  onDone: () => void;
};

function firstView(command: OverlayCommand, selection: string): View {
  switch (command.overlay) {
    case 'command':
      return { v: 'command' };
    case 'capture':
      return command.whole ? { v: 'shooting' } : { v: 'pick' };
    case 'clip':
      return { v: 'sheet', mode: 'clip', quote: command.text || selection || null };
    case 'ask':
      return { v: 'none' };
  }
}

/** Two frames: the browser has painted the page without us before the shot is taken. */
const painted = () =>
  new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 30))),
  );

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

const failure = (e: unknown, fallback: string) =>
  e instanceof RpcError && e.code === 'signed_out'
    ? 'Sign in to liveworkspace first.'
    : e instanceof RpcError && e.code === 'offline'
      ? 'You look to be offline.'
      : fallback;

export function Overlay({ command, target, before, selection, onHidden, onDone }: Props) {
  const [view, setView] = useState<View>(() => firstView(command, selection));
  const [appearance, setAppearance] = useState<Appearance>(() => appearanceOf('system'));
  // The page as it was when the person asked: a click in the overlay can drop their selection.
  const page = useMemo(
    () => pageContext(document, command.overlay === 'ask' ? command.text || selection : selection),
    [command, selection],
  );

  useEffect(() => {
    let live = true;
    void readSettings().then(
      (s) => live && setAppearance(appearanceOf(s.appearance)),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const close = (refocus = true) => {
    if (refocus) {
      if (target?.el.isConnected) restoreTarget(target);
      else if (before?.isConnected) before.focus({ preventScroll: true });
    }
    onDone();
  };

  const toast = (data: ToastData) => setView({ v: 'toast', toast: data });

  const shoot = async (area: Rect | null) => {
    onHidden(true);
    try {
      await painted();
      const shot = await rpc.captureVisible();
      const viewport = { w: window.innerWidth, h: window.innerHeight };
      const crop = area ?? { x: 0, y: 0, ...viewport };
      const base = await cropShot(shot, crop, viewport);
      onHidden(false);
      setView({ v: 'edit', base, area: crop });
    } catch (e) {
      onHidden(false);
      toast({ message: failure(e, 'This page could not be captured.'), tone: 'error' });
    }
  };

  // Commands that start with work rather than a view: Ask hands the page to the side panel; "whole" shoots at once.
  useEffect(() => {
    if (command.overlay === 'ask') {
      rpc.openAsk({ context: page }).then(
        () => onDone(),
        (e: unknown) => toast({ message: failure(e, 'Ask AI could not open.'), tone: 'error' }),
      );
    } else if (command.overlay === 'capture' && command.whole) {
      // oxlint-disable-next-line react/set-state-in-effect -- shoot sets state only after the shot, an external wait
      void shoot(null);
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once, for the command this overlay was made for
  }, []);

  const insert = async (item: ItemView) => {
    // The bar goes first, so focus and the caret are the page's again when the link goes in.
    setView({ v: 'none' });
    await nextFrame();
    if (target && insertLink(target, { url: item.url, title: item.title })) return onDone();
    if (before?.isConnected) before.focus({ preventScroll: true });
    // No field to put it in: the link goes on the clipboard instead (extension.md "Command bar").
    const copied = await copyText(item.url);
    toast({
      message: copied ? 'Link copied' : 'The link could not be copied',
      tone: copied ? 'ok' : 'error',
    });
  };

  const saved = (result: SendResult, place: Place) =>
    toast({
      message: `Saved to ${result.label}`,
      link: result.link,
      undo: result.undo == null ? undefined : { place, undo: result.undo },
    });

  const wrapper = `${appearance === 'dark' ? 'dark' : ''} fixed inset-0 font-sans text-slate-900 antialiased dark:text-slate-100`;

  return (
    <div className={wrapper} style={{ colorScheme: appearance }}>
      {view.v === 'command' && (
        <CommandBar
          appearance={appearance}
          initialQuery={command.overlay === 'command' ? (command.query ?? '') : ''}
          hasField={target !== null}
          onClose={() => close()}
          onInsert={(item) => void insert(item)}
          onAsk={() => {
            void rpc.openAsk({ context: page }).catch(() => undefined);
            close();
          }}
          onMakeCard={() =>
            setView({ v: 'sheet', mode: 'card', quote: page.selection ? page.text : null })
          }
          onCapture={() => setView({ v: 'pick' })}
        />
      )}
      {view.v === 'pick' && (
        <Picker
          onPick={(area) => {
            setView({ v: 'shooting' });
            void shoot(area);
          }}
          onCancel={() => close()}
        />
      )}
      {view.v === 'edit' && (
        <CaptureTray
          appearance={appearance}
          base={view.base}
          area={view.area}
          page={page}
          onClose={() => close()}
          onSaved={saved}
        />
      )}
      {view.v === 'sheet' && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-900/40 p-4"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
        >
          <SaveSheet
            layout="modal"
            appearance={appearance}
            mode={view.mode}
            page={page}
            quote={view.quote}
            initialKind="card"
            onClose={() => close()}
            onSaved={saved}
          />
        </div>
      )}
      {view.v === 'toast' && <Toast data={view.toast} onDone={() => close(false)} />}
    </div>
  );
}
