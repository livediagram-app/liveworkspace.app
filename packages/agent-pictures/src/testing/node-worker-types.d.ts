// ./node-worker.ts as another workspace's tests see it: those built for a Worker have no Node types to read it with.
import type { PictureTools } from '../tools';

export declare const contactSheet: PictureTools['contactSheet'];
export declare const drawSvg: PictureTools['drawSvg'];
