// The Design backgrounds' pictures as files of their own (blueprint site-build.md "CSS"; site-model.md "Rendering"):
// the renderer writes each design's SVG into the page's CSS as a `data:` image (what the editor shows), and the build
// moves each one into `_assets/design.<hash>.svg`, named from the sheet by an address beside it. The sheets stay small
// and render-blocking for their rules alone; a picture loads like any other, cached for good, once for every page
// that shows it. Pure.
import type { DrawnPage } from './draw';
import { file, TYPES } from './files';
import { shortHash } from './hash';
import type { BuildFile } from './types';

// A design's picture in a custom property, as designCss writes it.
const DESIGN_PICTURE = /(--ls-dz-[a-z0-9]+):url\("data:image\/svg\+xml,([^"]+)"\)/g;

/** The drawn pages with every design picture in their CSS moved into a file, the CSS naming the file instead, and the
 *  files (each once). */
export async function withDesignPictureFiles(
  drawn: readonly DrawnPage[],
): Promise<{ drawn: DrawnPage[]; files: BuildFile[] }> {
  const files = new Map<string, BuildFile>();
  const named = new Map<string, string>();
  const out: DrawnPage[] = [];
  for (const d of drawn) {
    const found = [...d.css.matchAll(DESIGN_PICTURE)];
    if (!found.length) {
      out.push(d);
      continue;
    }
    for (const m of found) {
      const encoded = m[2]!;
      if (named.has(encoded)) continue;
      const svg = decodeURIComponent(encoded);
      const f = await file(
        `_assets/design.${await shortHash(svg)}.svg`,
        TYPES.svg,
        svg,
        'immutable',
      );
      files.set(f.path, f);
      // The sheets sit in `_assets/` too, so the picture is named from beside them.
      named.set(encoded, f.path.slice('_assets/'.length));
    }
    const css = d.css.replace(
      DESIGN_PICTURE,
      (_, prop: string, encoded: string) => `${prop}:url("${named.get(encoded)}")`,
    );
    out.push({ ...d, css });
  }
  return { drawn: out, files: [...files.values()] };
}
