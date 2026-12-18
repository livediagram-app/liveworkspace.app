// A raster picture as an SVG of its own size (liveworkspace/docs/specs/021-mcp/mcp.md "Seeing a picture"), so the one
// renderer draws it down: `renderPng(pictureSvg(...), 1, maxSide)` is the picture at most `maxSide` px on its long
// edge, as a PNG. The size is stated in plain numbers, so renderPng parses it once, at the zoom that fits. resvg draws
// PNG, JPEG and GIF (its first frame); a WebP draws nothing, so a caller never hands it one.

const CHUNK = 0x8000;

function base64Of(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK)
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

/** The picture as an SVG `width` x `height` px that draws only it. `type` is its sniffed MIME type. */
export function pictureSvg(bytes: Uint8Array, type: string, width: number, height: number): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<image width="${width}" height="${height}" href="data:${type};base64,${base64Of(bytes)}"/></svg>`
  );
}
