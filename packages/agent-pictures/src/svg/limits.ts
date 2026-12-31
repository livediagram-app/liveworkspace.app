// What an SVG may cost to draw (liveworkspace/docs/specs/021-mcp/mcp.md "An SVG logo"), checked before any of it is.

/** The SVG's own size. A logo is a few kilobytes; a detailed crest a few hundred. Safe range: 1 to 5 MB. */
export const SVG_MAX_BYTES = 2 * 1024 * 1024;
/** Elements written in the file, and how deep they nest. Safe ranges: 5,000 to 20,000, and 32 to 128. */
export const SVG_MAX_ELEMENTS = 10_000;
export const SVG_MAX_DEPTH = 64;
/** Elements drawn once every use, pattern, mask, clip and marker is followed. Safe range: 10,000 to 50,000. */
export const SVG_MAX_DRAWN = 20_000;
/** Style sheet selectors, and the declarations they set on elements in all. */
export const SVG_MAX_SELECTORS = 1000;
export const SVG_MAX_STYLED = 200_000;
/** Letters of text. */
export const SVG_MAX_TEXT = 5000;
/** Dashes along every dashed line, together. */
export const SVG_MAX_DASHES = 50_000;
/** Steps of every filter, together; what their size costs is counted besides. */
export const SVG_MAX_FILTER_STEPS = 200;
/** The pictures inside it, decoded. */
export const SVG_MAX_PICTURE_PIXELS = 4_000_000;

/** The longest side it is drawn at, by default and at most, in pixels. */
export const SVG_DEFAULT_SIZE = 1024;
export const SVG_MIN_SIZE = 16;
export const SVG_MAX_SIZE = 2048;

/** What drawing it may take: CPU time, by the costs measured in cost.ts, and the renderer's own memory. */
export const SVG_MAX_CPU_MS = 6000;
export const SVG_MAX_MEMORY_BYTES = 80 * 1024 * 1024;
