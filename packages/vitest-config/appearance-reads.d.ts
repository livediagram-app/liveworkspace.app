/** Calls of the appearance-resolving theme helpers without the appearance, by file; see appearance-reads.js. */
export declare function appearanceLessThemeReads(
  root: string,
  dirs: readonly string[],
  names?: readonly string[],
): Record<string, number>;
/** Top-level arguments of the call whose `(` ends just before `from`. */
export declare function argumentCount(src: string, from: number): number;
