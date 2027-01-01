'use client';

// A linked file's face (liveworkspace/docs/specs/004-index/linked-files.md "What is drawn"). A photo its reader can open is
// drawn by the editor's own picture code, handed the bytes, so its crop, its mask and its corners are any picture's; any
// other file is a frame, its name row over its thumbnail or its sign. Gone, or not this reader's, says so in its place.
// Pointer-inert but for Choose Another File: the canvas drags and selects over it.
import { memo, useEffect, type ReactNode } from 'react';
import { extensionOf } from '@liveworkspace/files';
import {
  isLinkedPicture,
  LINKED_FILE_ROW,
  linkedFileFact,
  type LinkedFile,
} from '@liveworkspace/element-model/linked-file';
import { linkedFileSign } from '@liveworkspace/element-model/linked-file-sign';
import { linkedPageWidth } from '@liveworkspace/element-model/svg-render-linked-file';
import { Glyph, Prims } from '@liveworkspace/ui';
import type { ImageBlobState } from '../../hooks/persistence/useImageBlobUrl';
import { useSettledZoomSelector } from '../canvas/CanvasZoomContext';
import { chooseLinkedFile } from './linked-file-desk';
import { tellLinkedFileName } from './linked-file-names';
import { linkedFileWords as words } from './linked-file-words';
import type { LinkedFileRead } from './linked-file-reads';
import {
  needsWholePicture,
  useLinkedFile,
  useLinkedPicture,
  useLinkedThumb,
} from './useLinkedFile';

export type LinkedFileElementProps = {
  element: { id: string; width: number; height: number; linkedFile: LinkedFile };
  // Whoever may set a picture here.
  canChoose: boolean;
  // A gone photo's name row: a canvas's; a document's writing already says what was there.
  goneRow: boolean;
  // The editor's own picture, drawn from `source`; `name` is its words where it has no description.
  picture: (source: ImageBlobState, name: string) => ReactNode;
};

type Here = Extract<LinkedFileRead, { status: 'here' }>;

export const LinkedFileElement = memo(function LinkedFileElement({
  element,
  canChoose,
  goneRow,
  picture,
}: LinkedFileElementProps) {
  const stored = element.linkedFile;
  const read = useLinkedFile(stored.id);
  // Its element is read out by the same name (./linked-file-names). While nothing answers, the last one stands.
  const called =
    read.status === 'here' ? read.item.title : read.status === 'gone' ? null : undefined;
  useEffect(() => {
    if (called !== undefined) tellLinkedFileName(stored.id, called);
  }, [stored.id, called]);
  // What it says of itself now, and until then what it said when it was placed.
  const now: LinkedFile =
    read.status === 'here' ? { ...read.file, id: stored.id, name: read.item.title } : stored;
  const box = { width: element.width, height: element.height };
  if (read.status === 'gone') {
    const framed = goneRow || !isLinkedPicture(now);
    return (
      <Frame file={now} framed={framed} state="gone">
        <Gone
          file={now}
          width={box.width}
          height={box.height - (framed ? LINKED_FILE_ROW : 0)}
          onChoose={canChoose ? () => chooseLinkedFile(element.id) : undefined}
        />
      </Frame>
    );
  }
  if (!isLinkedPicture(now))
    return (
      <Frame file={now} framed state={read.status}>
        {read.status === 'here' ? (
          <Thumb file={now} thumb={read.file.thumb} box={box} />
        ) : (
          <Waiting name={now.name} />
        )}
      </Frame>
    );
  return read.status === 'here' ? (
    <Photo read={read} file={now} box={box} picture={picture} />
  ) : (
    <>{picture({ status: 'loading' }, now.name)}</>
  );
});

function Photo({
  read,
  file,
  box,
  picture,
}: {
  read: Here;
  file: LinkedFile;
  box: { width: number; height: number };
  picture: LinkedFileElementProps['picture'];
}) {
  const side = Math.max(box.width, box.height);
  const whole = useSettledZoomSelector((zoom) =>
    needsWholePicture(file.name, read.file, side * zoom * (globalThis.devicePixelRatio ?? 1)),
  );
  const source = useLinkedPicture(file.id, read.file, whole);
  // Bytes no browser draws (a photo kept in a kind of its own): the file is there, so it is shown as any file is.
  if (source.status === 'broken')
    return (
      <Frame file={file} framed state="here">
        <Plain file={file} />
      </Frame>
    );
  return <>{picture(source, file.name)}</>;
}

function Frame({
  file,
  framed,
  state,
  children,
}: {
  file: LinkedFile;
  framed: boolean;
  state: LinkedFileRead['status'];
  children: ReactNode;
}) {
  return (
    <div
      data-linked-file={state}
      className={`flex h-full w-full flex-col overflow-hidden font-sans ${
        framed
          ? 'rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900'
          : 'rounded-md'
      }`}
    >
      {framed ? <NameRow file={file} /> : null}
      <div className="relative min-h-0 w-full flex-1">{children}</div>
    </div>
  );
}

/** A file's sign, name and one fact, 28 px tall: the frame's top. */
function NameRow({ file }: { file: LinkedFile }) {
  const fact = linkedFileFact(file);
  return (
    <div
      data-linked-file-name=""
      className="pointer-events-none flex h-7 w-full shrink-0 items-center gap-1.5 border-b border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-900"
    >
      <Sign file={file} size={13} className="text-slate-600 dark:text-slate-300" />
      <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
        {file.name}
      </span>
      {fact ? (
        <span className="shrink-0 text-[10.5px] tabular-nums text-slate-600 dark:text-slate-400">
          {fact}
        </span>
      ) : null}
    </div>
  );
}

export function Sign({
  file,
  size,
  className = '',
}: {
  file: Pick<LinkedFile, 'name' | 'group'>;
  size: number;
  className?: string;
}) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 ${className}`}>
      <Glyph size={size} units={24}>
        <Prims prims={linkedFileSign(file.name, file.group)} />
      </Glyph>
    </span>
  );
}

const GROUND = 'bg-slate-100 dark:bg-slate-800';

function Waiting({ name }: { name: string }) {
  return (
    <div
      role="status"
      aria-label={words.loading(name)}
      className={`absolute inset-0 animate-pulse motion-reduce:animate-none ${GROUND}`}
    />
  );
}

/** A file with no picture of its own: its sign over its extension. */
function Plain({ file }: { file: LinkedFile }) {
  const ext = extensionOf(file.name);
  return (
    <div
      className={`absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-hidden text-slate-500 dark:text-slate-300 ${GROUND}`}
    >
      <Sign file={file} size={38} />
      {ext ? (
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {ext}
        </span>
      ) : null}
    </div>
  );
}

function Thumb({
  file,
  thumb,
  box,
}: {
  file: LinkedFile;
  thumb: number | undefined;
  box: { width: number };
}) {
  const src = useLinkedThumb(file.id, thumb);
  if (src === undefined) return <Waiting name={file.name} />;
  if (src === null) return <Plain file={file} />;
  if (file.group === 'pdf')
    return (
      <div className="absolute inset-0 flex items-start justify-center overflow-hidden bg-slate-200/70 pt-3 dark:bg-slate-800">
        <img
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          className="pointer-events-none block h-auto max-w-none select-none bg-white shadow-md"
          style={{ width: linkedPageWidth(box.width) }}
        />
      </div>
    );
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover ${GROUND}`}
    />
  );
}

// What each part of the gone look needs of the room under the name row, in canvas px: the words drop away from the last
// to the first as it gets smaller, and the sign stays.
const ROOM = {
  title: { width: 190, height: 62 },
  line: { width: 220, height: 84 },
  button: { width: 170, height: 128 },
} as const;

function Gone({
  file,
  width,
  height,
  onChoose,
}: {
  file: LinkedFile;
  width: number;
  height: number;
  onChoose: (() => void) | undefined;
}) {
  const fits = (part: keyof typeof ROOM) =>
    width >= ROOM[part].width && height >= ROOM[part].height;
  return (
    <div
      role="status"
      aria-label={`${file.name}. ${words.gone} ${words.goneLine}`}
      className={`absolute inset-0 flex flex-col items-center justify-center gap-1 overflow-hidden p-1 text-center ${GROUND}`}
    >
      <Sign
        file={file}
        size={22}
        className={`text-slate-500 dark:text-slate-400 ${fits('title') ? 'mb-1' : ''}`}
      />
      {fits('title') ? (
        <span className="text-[13px] font-semibold leading-5 text-slate-800 dark:text-slate-100">
          {words.gone}
        </span>
      ) : null}
      {fits('line') ? (
        <span className="text-xs leading-4 text-slate-600 dark:text-slate-400">
          {words.goneLine}
        </span>
      ) : null}
      {onChoose && fits('button') ? (
        <button
          type="button"
          // The control's own press, never the canvas's select-and-drag.
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onChoose();
          }}
          className="pointer-events-auto relative mt-2.5 h-8 cursor-pointer rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 transition-colors touch-target hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {words.chooseAnother}
        </button>
      ) : null}
    </div>
  );
}
