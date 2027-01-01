// list_images, upload_image, delete_image and the imageId check (docs/specs/015-api/mcp-server.md §4.5b to §4.5d): the suite
// every product's MCP runs, over this one's tools.
import * as pictures from '@liveworkspace/agent-pictures/testing/pictures';
import { describeImageTools } from '@liveworkspace/mcp-kit/testing/image-tools-suite';
import { vi } from 'vitest';
import { IMAGES_UNAVAILABLE } from './image-tools';
import { registerTools } from './tools';

// What draws pictures, as Node runs it: the real renderer and decoders.
vi.mock(
  '@liveworkspace/agent-pictures/worker',
  () => import('@liveworkspace/agent-pictures/testing/node-worker'),
);

// A tab's own preview is not drawn here.
vi.mock('@liveworkspace/mcp-kit/render', () => ({ svgToPngBase64: async () => 'cG5n' }));

describeImageTools({
  registerTools,
  noun: 'document',
  collection: 'documents',
  imagesUnavailable: IMAGES_UNAVAILABLE,
  pictures,
  placesImages: true,
});
