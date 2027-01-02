'use client';
// The device held on the canvas (docs/specs/004-interface-design/device-preview.md "The device stays, the page
// moves"): a layer of its own between the page and the controls over it, in screen px and out of the layer that pans,
// so a scroll moves the page alone. It draws the dimming over the page outside the body, the strip under the camera
// that the page starts below, the body, and the line that
// names the page and the device. None of it takes a press. A phone's own editor has the slim ring instead (SlimRing),
// and Custom has no body.
import { useLayoutEffect } from 'react';
import dynamic from 'next/dynamic';
import { useAppearance } from '@livesites/ui';
import { googleFontsHref, themeFonts } from '@livesites/design/site';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { loadFade } from '../chrome/load-fade';
import { frameDeviceLabel } from '../devices';
import { useSiteEditor } from '../site-editor-store';
import { useFontsSettled } from '../site-fonts-settled';
import { useSite } from '../useSite';
import { PageLine } from './PageLine';
import { ScreenStrip } from './ScreenStrip';
import { dimStrips, stageOf, type HoldView } from './device-hold';
import { setHold, useHold } from './hold-store';
import { shownBody, type ShownBody } from './shown-body';
import { useCameraOpen } from './useCameraOpen';
import { usePageGround } from './usePageGround';
import { useSelectedBoxes } from './useSelectedBoxes';

const DeviceBody = dynamic(() => import('./DeviceBody'), { ssr: false });

/** What the page outside the screen is dimmed with: the canvas's own ground, so it reads as further away. */
const DIM = { light: 'rgba(248,248,245,.7)', dark: 'rgba(9,14,26,.76)' } as const;

/** Between the page's line and the body, in screen px. */
const LINE_GAP = 9;

type Props = HoldView & { canvas: { width: number; height: number } };

export function DeviceStage(props: Props) {
  const frame = useSiteEditor((s) => s.frame);
  const phone = useIsMobileViewport();
  const { site } = useSite();
  const body = shownBody(frame);
  const { width, height } = props.canvas;
  useLayoutEffect(() => setHold({ canvas: { width, height } }), [width, height]);
  if (!site || phone || !body || props.canvas.height === 0) return null;
  return <Held {...props} body={body} device={frameDeviceLabel(frame)} />;
}

function Held({ zoom, offset, canvas, body, device }: Props & { body: ShownBody; device: string }) {
  const { appearance } = useAppearance();
  const { site } = useSite();
  const placed = useSiteEditor((s) => s.placed);
  const pageId = useSiteEditor((s) => s.pageId);
  const settled = useFontsSettled(googleFontsHref(themeFonts(site!.theme)));
  const { clearance, pageHeight } = useHold();
  const { geometry: g } = body;
  const stage = stageOf({ view: { zoom, offset }, canvas, clearance, body, pageHeight });
  const selected = useSelectedBoxes(body.size.width);
  const open = useCameraOpen(body, stage.scroll - body.strip, selected.node ?? selected.section);
  const ground = usePageGround(body.strip);
  const page = site!.pages.find((p) => p.id === pageId) ?? site!.pages[0];
  const left = stage.page.left - g.screen.x * zoom;
  const top = stage.screenTop - g.screen.y * zoom;
  const radius = g.bodyRadii.map((r) => `${r * zoom}px`).join(' ');
  const strips = dimStrips(
    stage.page,
    canvas.height,
    selected.section && {
      top: stage.page.top + selected.section.top * zoom,
      bottom: stage.page.top + (selected.section.top + selected.section.height) * zoom,
    },
  );
  return (
    <div
      data-device-stage=""
      data-canvas-over-page=""
      className={`pointer-events-none absolute inset-0 overflow-clip ${loadFade(placed && settled)}`}
    >
      {strips.map((s, i) => (
        <div
          key={i}
          aria-hidden
          data-page-dim=""
          className="absolute overflow-hidden"
          style={{
            left: stage.page.left,
            width: body.size.width * zoom,
            top: s.top,
            height: s.height,
          }}
        >
          {/* The body's outline cut out of the dimming: a box of that shape whose spread is all there is round it. */}
          <div
            className="absolute"
            style={{
              left: -g.screen.x * zoom,
              top: top - s.top,
              width: g.width * zoom,
              height: g.height * zoom,
              borderRadius: radius,
              boxShadow: `0 0 0 ${Math.ceil(canvas.height * 2)}px ${DIM[appearance === 'dark' ? 'dark' : 'light']}`,
            }}
          />
        </div>
      ))}
      <div
        data-device-place=""
        className="absolute left-0 top-0"
        style={{ transform: `translate(${left}px, ${top}px)` }}
      >
        {stage.scroll < body.strip ? (
          <ScreenStrip
            geometry={g}
            strip={body.strip}
            scale={zoom}
            slid={stage.scroll}
            ground={ground}
          />
        ) : null}
        <DeviceBody
          geometry={g}
          scale={zoom}
          finish={appearance === 'dark' ? 'graphite' : 'silver'}
          cameraOpen={open}
        />
      </div>
      {page ? (
        <div
          className="absolute left-0 top-0"
          style={{ transform: `translate(${left}px, ${top - LINE_GAP}px) translateY(-100%)` }}
        >
          <PageLine pageId={page.id} title={page.title || 'Untitled Page'} device={device} ground />
        </div>
      ) : null}
    </div>
  );
}
