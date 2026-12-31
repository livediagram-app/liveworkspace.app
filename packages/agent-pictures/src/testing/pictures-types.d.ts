// ./pictures.ts as another workspace's tests see it: those built for a Worker have no Node types to read it with.
type Rgba = { width: number; height: number; data: Uint8Array };

export declare const fixture: (name: string) => Uint8Array;
export declare const pixelsOf: (png: Uint8Array) => Promise<Rgba>;
export declare const quartersOf: (
  rgba: Rgba,
  box?: [left: number, top: number, width: number, height: number],
) => string[];
