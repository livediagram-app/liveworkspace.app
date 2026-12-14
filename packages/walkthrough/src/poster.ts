// A screen recording's poster frame (liveworkspace/docs/specs/006-media/walkthroughs.md "Poster frames"): about a second
// in, one frame of the shared tab (the camera bubble in it, when on) drawn WALKTHROUGH_POSTER_WIDTH wide and kept as a
// JPEG, which the save sends after the media. Best effort: a frame that can't be drawn is no poster, never a failed
// recording.

import {
  WALKTHROUGH_POSTER_MAX_BYTES,
  WALKTHROUGH_POSTER_TYPE,
  WALKTHROUGH_POSTER_WIDTH,
} from '@liveworkspace/media/walkthrough';

// How long into the recording the frame is taken: past the count's last frame, with the presenter's view settled.
export const POSTER_AT_MS = 1000;
export const POSTER_QUALITY = 0.72;
// The longest the tab's first frame is waited for before giving up on a poster.
export const POSTER_WAIT_MS = 3000;

/** The poster's size: the frame's own proportions, at most WALKTHROUGH_POSTER_WIDTH on its longer side, never larger
 *  than the frame. Null for a frame with no size. */
export function posterSize(
  width: number,
  height: number,
): { width: number; height: number } | null {
  if (!(width > 0 && height > 0)) return null;
  const scale = Math.min(1, WALKTHROUGH_POSTER_WIDTH / width, WALKTHROUGH_POSTER_WIDTH / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** One frame of `source` as the poster's JPEG, or null where the browser can't draw or encode it. */
export function drawPoster(
  source: CanvasImageSource,
  width: number,
  height: number,
): Promise<Blob | null> {
  const size = posterSize(width, height);
  if (!size) return Promise.resolve(null);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      context.drawImage(source, 0, 0, size.width, size.height);
      canvas.toBlob(
        (blob) =>
          resolve(
            blob &&
              blob.type === WALKTHROUGH_POSTER_TYPE &&
              blob.size > 0 &&
              blob.size <= WALKTHROUGH_POSTER_MAX_BYTES
              ? blob
              : null,
          ),
        WALKTHROUGH_POSTER_TYPE,
        POSTER_QUALITY,
      );
    } catch (err) {
      console.warn('[walkthroughs] poster not drawn', err);
      resolve(null);
    }
  });
}

/** The shared tab's current frame as a poster: its video track played muted into a detached video element, drawn once
 *  its first frame is there, or null after POSTER_WAIT_MS. The track is the recording's own and is left running. */
export async function grabPoster(
  display: MediaStream,
  wait: number = POSTER_WAIT_MS,
): Promise<Blob | null> {
  const track = display.getVideoTracks()[0];
  if (!track || track.readyState === 'ended') return null;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    video.srcObject = new MediaStream([track]);
    const shown = new Promise<boolean>((resolve) => {
      // HAVE_CURRENT_DATA: a frame to draw.
      if (video.readyState >= 2) return resolve(true);
      video.addEventListener('loadeddata', () => resolve(true), { once: true });
      video.addEventListener('error', () => resolve(false), { once: true });
      timer = setTimeout(() => resolve(false), wait);
    });
    void video.play()?.catch(() => undefined);
    if (!(await shown)) return null;
    return await drawPoster(video, video.videoWidth, video.videoHeight);
  } catch (err) {
    console.warn('[walkthroughs] poster not grabbed', err);
    return null;
  } finally {
    clearTimeout(timer);
    video.pause();
    video.srcObject = null;
  }
}
