// ./worker.ts as Node runs it, for a test that stands it in: the real renderer and the real decoder, read from disk.
import { createPictureTools } from '../tools';
import { nodeRenderer, nodeWebp } from './node-tools';

export const { contactSheet, drawSvg } = createPictureTools(nodeRenderer, nodeWebp);
