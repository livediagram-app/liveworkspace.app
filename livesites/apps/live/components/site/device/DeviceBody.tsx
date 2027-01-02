'use client';
// The body drawn round the screen (docs/specs/004-interface-design/device-preview.md "The device round the page"):
// its shadow, one CSS box-shadow on a plain rounded box, then the ring, its stand or base, and its camera. Sized in
// screen px, so it is drawn at the size it is shown and sharp at any zoom. It takes no press. Loaded only once a
// device is shown (next/dynamic, where it is used).
import { memo, useId } from 'react';
import {
  BODY_DETAIL_ZOOM,
  bodyCamera,
  bodyDrawing,
} from '@liveworkspace/design-model/device-body-drawing';
import { bodyShadow, type BodyFinish } from '@liveworkspace/design-model/device-body-finish';
import type { DeviceBodyGeometry } from '@liveworkspace/design-model/device-body';
import { svgNodes } from './SvgNodes';

export type DeviceBodyProps = {
  geometry: DeviceBodyGeometry;
  /** Screen px to one of the device's. */
  scale: number;
  finish: BodyFinish;
  /** What is under the camera is hovered, focused or selected: the camera is an outline. */
  cameraOpen?: boolean;
};

const Ring = memo(function Ring({
  geometry,
  finish,
  detail,
}: Pick<DeviceBodyProps, 'geometry' | 'finish'> & { detail: boolean }) {
  const id = `body${useId().replace(/\W/g, '')}`;
  return <>{svgNodes(bodyDrawing(geometry, { finish, id, detail }))}</>;
});

export const DeviceBody = memo(function DeviceBody({
  geometry,
  scale,
  finish,
  cameraOpen = false,
}: DeviceBodyProps) {
  const width = geometry.width * scale;
  const height = geometry.height * scale;
  return (
    <div
      aria-hidden
      data-device-body={finish}
      className="pointer-events-none absolute left-0 top-0"
    >
      {/* Drawn once at the device's own size and scaled on its own layer: a wide blur drawn again at every step of a
          zoom is most of that step's work, and a shadow is soft at any size. The body itself is never scaled. */}
      <div
        data-device-shadow=""
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{
          width: geometry.width,
          height: geometry.height,
          borderRadius: geometry.bodyRadii.map((r) => `${r}px`).join(' '),
          boxShadow: bodyShadow(finish),
          transform: `scale(${scale})`,
        }}
      />
      <svg
        className="absolute left-0 top-0 block overflow-visible"
        width={width}
        height={height}
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        focusable="false"
      >
        <Ring geometry={geometry} finish={finish} detail={scale >= BODY_DETAIL_ZOOM} />
        <g data-device-camera={cameraOpen ? 'open' : 'solid'}>
          {svgNodes(bodyCamera(geometry, cameraOpen))}
        </g>
      </svg>
    </div>
  );
});

export default DeviceBody;
