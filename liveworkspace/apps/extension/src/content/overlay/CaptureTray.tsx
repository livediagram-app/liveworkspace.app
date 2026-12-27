// Capture after the shot (extension.md "Capture"): the crop over the dimmed page, marked up with Box, Arrow, Text
// and Blur (Undo takes the last mark back), and the tray below it choosing where it goes.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { isComposingKey } from '@liveworkspace/ui/composing-key';
import type { AskContext } from '../../background/ask';
import type { Place, SendPayload, SendResult } from '../../shared/places';
import type { Appearance } from '../../shared/types';
import { capSize, placeCrop, rectBetween, type Point, type Rect } from './crop';
import { ArrowIcon, BlurIcon, BoxIcon, TextIcon, UndoIcon } from './icons';
import { trapTab } from './keys';
import { drawMarkup, isShape, type Shape, type Tool } from './markup';
import { SaveSheet } from './SaveSheet';
import { TipButton } from '../../ui/TipButton';

const TOOLS: { tool: Tool; label: string; Icon: typeof BoxIcon }[] = [
  { tool: 'box', label: 'Box', Icon: BoxIcon },
  { tool: 'arrow', label: 'Arrow', Icon: ArrowIcon },
  { tool: 'text', label: 'Text', Icon: TextIcon },
  { tool: 'blur', label: 'Blur', Icon: BlurIcon },
];

type Props = {
  appearance: Appearance;
  base: HTMLCanvasElement;
  /** Where the shot was taken from, in CSS px: its scale against `base` keeps strokes the same at any pixel ratio. */
  area: Rect;
  page: AskContext;
  onClose: () => void;
  onSaved: (result: SendResult, place: Place) => void;
};

/** The picture to send: the crop with its marks, its longest edge capped (crop.ts MAX_EDGE). */
export function composeImage(
  base: HTMLCanvasElement,
  shapes: Shape[],
  scale: number,
): NonNullable<SendPayload['image']> {
  const full = document.createElement('canvas');
  full.width = base.width;
  full.height = base.height;
  const ctx = full.getContext('2d');
  if (ctx) drawMarkup(ctx, base, { w: base.width, h: base.height }, shapes, scale);
  const size = capSize({ w: base.width, h: base.height });
  let out = full;
  if (size.w !== base.width) {
    out = document.createElement('canvas');
    out.width = size.w;
    out.height = size.h;
    out.getContext('2d')?.drawImage(full, 0, 0, size.w, size.h);
  }
  return { dataUrl: out.toDataURL('image/png'), width: size.w, height: size.h };
}

export function CaptureTray({ appearance, base, area, page, onClose, onSaved }: Props) {
  const [tool, setTool] = useState<Tool>('box');
  const [shapes, setShapes] = useState<Shape[]>([]);
  const scale = base.width / Math.max(1, area.w);
  const root = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLDivElement>(null);
  const [trayHeight, setTrayHeight] = useState(240);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  useLayoutEffect(() => {
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (tray.current) setTrayHeight(tray.current.offsetHeight);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  // Focus the dialog itself, so its keys work at once without a tool's tooltip opening over the tray.
  useEffect(() => root.current?.focus({ preventScroll: true }), []);

  const room = { x: 16, y: 16, w: viewport.w - 32, h: viewport.h - trayHeight - 26 - 32 };
  const shown = placeCrop(area, room);
  const undo = () => setShapes((s) => s.slice(0, -1));

  const onKeyDown = (e: KeyboardEvent) => {
    if (isComposingKey(e)) return;
    if (
      trapTab(
        e,
        root.current as HTMLElement,
        (root.current?.getRootNode() as ShadowRoot | null)?.activeElement ?? null,
      )
    )
      return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (
      e.key.toLowerCase() === 'z' &&
      (e.metaKey || e.ctrlKey) &&
      !(e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement)
    ) {
      e.preventDefault();
      undo();
    }
  };

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Capture"
      onKeyDown={onKeyDown}
      className="pointer-events-auto fixed inset-0 outline-none"
    >
      <div className="absolute inset-0 bg-slate-900/50" />
      <Stage
        base={base}
        shown={shown}
        scale={scale}
        tool={tool}
        shapes={shapes}
        onShape={(s) => setShapes((list) => [...list, s])}
      />
      <div
        ref={tray}
        className="absolute bottom-[26px] left-1/2 w-[min(1100px,calc(100vw-32px))] -translate-x-1/2 animate-rise rounded-2xl bg-white p-3.5 shadow-[0_30px_60px_-16px_rgba(15,23,42,0.5)] ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10"
      >
        <SaveSheet
          layout="tray"
          mode="capture"
          appearance={appearance}
          page={page}
          getImage={() => composeImage(base, shapes, scale)}
          onClose={onClose}
          onSaved={onSaved}
          aside={
            <div
              role="toolbar"
              aria-label="Mark up"
              aria-orientation="vertical"
              className="flex flex-col gap-1.5 border-r border-slate-200 pr-3.5 dark:border-slate-700"
            >
              {TOOLS.map(({ tool: t, label, Icon }) => (
                <TipButton
                  key={t}
                  label={label}
                  side="right"
                  aria-pressed={tool === t}
                  onClick={() => setTool(t)}
                  className={`size-10! rounded-[9px]! ${
                    tool === t
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon />
                </TipButton>
              ))}
              <TipButton
                label="Undo"
                side="right"
                disabled={!shapes.length}
                onClick={undo}
                className="size-10! rounded-[9px]! disabled:cursor-default disabled:opacity-40"
              >
                <UndoIcon />
              </TipButton>
            </div>
          }
        />
      </div>
    </div>
  );
}

type StageProps = {
  base: HTMLCanvasElement;
  shown: Rect;
  scale: number;
  tool: Tool;
  shapes: Shape[];
  onShape: (shape: Shape) => void;
};

/** The crop on a canvas at full resolution, shown at `shown`, drawn on in the crop's own pixels. */
function Stage({ base, shown, scale, tool, shapes, onShape }: StageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [start, setStart] = useState<Point | null>(null);
  const [typing, setTyping] = useState<{ at: Point; css: Point } | null>(null);
  const frame = useRef(0);

  // One draw per frame however fast the pointer moves.
  useEffect(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const ctx = canvas.current?.getContext('2d');
      if (ctx)
        drawMarkup(
          ctx,
          base,
          { w: base.width, h: base.height },
          draft ? [...shapes, draft] : shapes,
          scale,
        );
    });
    return () => cancelAnimationFrame(frame.current);
  }, [base, shapes, draft, scale]);

  const perCss = base.width / Math.max(1, shown.w);
  const toCrop = (e: PointerEvent): Point => {
    const box = canvas.current?.getBoundingClientRect();
    return {
      x: (e.clientX - (box?.left ?? 0)) * perCss,
      y: (e.clientY - (box?.top ?? 0)) * perCss,
    };
  };
  const shapeFor = (a: Point, b: Point): Shape => {
    if (tool === 'arrow') return { tool: 'arrow', from: a, to: b };
    const rect = rectBetween(a, b, { w: base.width, h: base.height });
    return tool === 'blur' ? { tool: 'blur', rect } : { tool: 'box', rect };
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const p = toCrop(e);
    if (tool === 'text') {
      // Let the open field's blur commit first, then start a new one here. Asked for here: React hears no blur from a
      // field it is taking away, and the label being typed would go with it.
      e.preventDefault();
      const root = canvas.current?.getRootNode() as Document | ShadowRoot | undefined;
      if (typing) (root?.activeElement as HTMLElement | null)?.blur();
      const box = canvas.current?.getBoundingClientRect();
      setTyping({
        at: p,
        css: { x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) },
      });
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setStart(p);
  };
  const move = (e: PointerEvent) => {
    if (start) setDraft(shapeFor(start, toCrop(e)));
  };
  const up = (e: PointerEvent) => {
    if (!start) return;
    const shape = shapeFor(start, toCrop(e));
    setStart(null);
    setDraft(null);
    if (isShape(shape)) onShape(shape);
  };

  return (
    <div
      className="absolute"
      style={{ left: shown.x, top: shown.y, width: shown.w, height: shown.h }}
    >
      <canvas
        ref={canvas}
        width={base.width}
        height={base.height}
        aria-label="The capture. Drag on it to mark it up."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        className={`block size-full shadow-[0_0_0_2px_#fff,0_0_0_3px_rgba(15,23,42,0.4)] ${tool === 'text' ? 'cursor-text' : 'cursor-crosshair'}`}
      />
      {typing && (
        <TextField
          key={`${typing.at.x}:${typing.at.y}`}
          at={typing.css}
          onDone={(text) => {
            setTyping(null);
            const shape: Shape = { tool: 'text', at: typing.at, text };
            if (isShape(shape)) onShape(shape);
          }}
        />
      )}
    </div>
  );
}

function TextField({ at, onDone }: { at: Point; onDone: (text: string) => void }) {
  const [text, setText] = useState('');
  const done = useRef(false);
  const finish = (value: string) => {
    if (done.current) return;
    done.current = true;
    onDone(value);
  };
  return (
    <input
      autoFocus
      value={text}
      aria-label="Label text"
      placeholder="Type a label"
      onChange={(e) => setText(e.target.value)}
      onBlur={() => finish(text)}
      onKeyDown={(e) => {
        // An input method's own Enter and Escape pick or drop a word, never the label.
        if (isComposingKey(e)) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(text);
        } else if (e.key === 'Escape') {
          // Escape drops this label, not the whole capture.
          e.preventDefault();
          e.stopPropagation();
          finish('');
        }
      }}
      className="absolute h-7 w-56 -translate-y-1/2 rounded-md bg-rose-600 px-2 text-[13px] font-semibold text-white outline-none placeholder:text-rose-100"
      style={{ left: at.x, top: at.y }}
    />
  );
}
