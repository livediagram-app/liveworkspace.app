'use client';

// An image on the stage (liveworkspace/docs/specs/006-media/file-viewer.md "How each file opens"): the image viewer's own
// stage, zoom and gestures (@liveworkspace/ui/viewer-parts) between the file viewer's bars. Its address is asked for again
// once if it has run out.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ViewerStage,
  ZOOM_MAX,
  ZOOM_MIN,
  useRoomSize,
  useZoomView,
  zoomPercent,
} from '@liveworkspace/ui/viewer-parts';
import { Opening } from '../chrome/Opening';
import { ZoomTools } from '../chrome/controls';
import { failureOf, type Failure } from '../failure';
import { useFrame, useFrameKeys } from '../frame';
import type { ViewerFile } from '../types';

const ROOM = {
  phone: 'inset-x-0 top-2.5 bottom-2.5',
  phoneStrip: 'inset-x-0 top-2.5 bottom-[74px]',
  tablet: 'inset-x-[72px] inset-y-6',
  desktop: 'inset-x-[100px] inset-y-6',
};

export function ImageView({
  file,
  near,
  strip,
}: {
  file: ViewerFile;
  /** The files either side: an image among them loads ahead. */
  near: readonly ViewerFile[];
  /** The phone's strip stands under it. */
  strip: boolean;
}) {
  const { client, tools, layout, report, move, close } = useFrame();
  const room = useRef<HTMLDivElement>(null);
  const roomSize = useRoomSize(room);
  const zoomed = useZoomView(file.id, roomSize);
  const why = useRef<Failure>('broken');
  const ready = zoomed.natural !== null;

  useEffect(() => {
    if (ready) report(file.id, 'ready');
  }, [ready, report, file.id]);

  // Once this one is there: the browser keeps the bytes, so a move shows the next at once.
  const ahead = near.filter((f) => f.file.group === 'image');
  const names = ahead.map((f) => f.id).join(' ');
  const list = useRef(ahead);
  useEffect(() => {
    list.current = ahead;
  });
  useEffect(() => {
    if (!ready || typeof Image === 'undefined') return;
    for (const f of list.current)
      client.address(f.id, f.share).then(
        ({ url }) => {
          new Image().src = url;
        },
        () => undefined,
      );
  }, [ready, names, client]);

  useFrameKeys((e) => {
    if (e.key === '+' || e.key === '=') zoomed.zoom(1);
    else if (e.key === '-') zoomed.zoom(-1);
    else if (e.key === '0') zoomed.fit();
    else return false;
    return true;
  });

  const { scale } = zoomed.view;
  const where = layout.phone
    ? strip
      ? ROOM.phoneStrip
      : ROOM.phone
    : layout.tablet
      ? ROOM.tablet
      : ROOM.desktop;
  return (
    <>
      <ViewerStage
        image={{
          key: file.id,
          name: file.name,
          renews: true,
          src: async (_signal, again) => {
            try {
              return (await client.address(file.id, file.share, again)).url;
            } catch (error) {
              why.current = failureOf(error);
              return null;
            }
          },
        }}
        zoomed={zoomed}
        room={room}
        roomSize={roomSize}
        onMove={move}
        onClose={close}
        roomClassName={where}
        loadingFace={<Opening name={file.name} />}
        onMissing={() => report(file.id, why.current)}
      />
      {tools && !layout.phone
        ? createPortal(
            <ZoomTools
              percent={zoomPercent(scale)}
              canOut={scale > ZOOM_MIN}
              canIn={ready && scale < ZOOM_MAX}
              onZoom={zoomed.zoom}
              onFit={zoomed.fit}
            />,
            tools,
          )
        : null}
    </>
  );
}
