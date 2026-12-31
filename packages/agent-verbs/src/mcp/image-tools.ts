// The MCP's gallery writers (docs/specs/015-api/mcp-server.md §4.5c and §4.5d): upload_image adds a picture to the
// user's image gallery, delete_image removes pictures from it. The gallery is the person's, or a space's, across every app, so
// the words are the same in each but the file's; each product lists them beside its list_images, and each MCP's handlers are thin wiring
// over ../images/upload.ts and ../images/remove.ts.

import { MAX_IMAGE_MB } from '@liveworkspace/media';
import { IMAGE_REMOVE_MAX } from '../images/remove';
import {
  deleteImageOutput,
  deleteImageShape,
  uploadImageOutput,
  uploadImageShape,
  type FileArg,
} from './image-schema';
import { mcpTool } from './tool';

/** A product's gallery writers, its file named as its other tools name it. */
export const createGalleryTools = <A extends string>(file: FileArg<A>) => ({
  mcpUploadImage: mcpTool('upload_image', {
    behaviour: 'write',
    // A url is fetched from the open web.
    openWorld: true,
    title: 'Upload an image',
    description:
      `Add a picture to the image gallery of the space the ${file.noun} is in (${file.arg}), or else the user’s own ` +
      '(My Work), so an image element can show it. Use it to give what you build its subject’s own pictures (a product ' +
      'shot, a logo, a screenshot) that the person gave you or that you found and they may use: base64 in data, or a ' +
      `public https URL in url to fetch. PNG, JPEG, WebP or GIF, up to ${MAX_IMAGE_MB} MB, or an SVG, which is stored as ` +
      'a sharp PNG with its see-through background (size picks its pixels). Answers its id (for an image element’s imageId), size and gallery (where it went); the same ' +
      'bytes again answer the picture already there (deduped). It shows as Made by AI. A full gallery is refused; ' +
      'delete_image makes room.',
    inputSchema: uploadImageShape(file),
    outputSchema: uploadImageOutput,
  }),

  mcpDeleteImage: mcpTool('delete_image', {
    behaviour: 'destructive',
    idempotent: true,
    title: 'Delete images from the gallery',
    description:
      `Remove pictures from the user’s own image gallery, or a space’s (${file.arg} or teamId; only its admins can), ` +
      `by id from list_images (1 to ${IMAGE_REMOVE_MAX} a call). A picture an item places, or a Library item holds, is ` +
      'kept and answered in_use, naming the items; force true removes it anyway, and every element that places it then ' +
      'shows a broken picture. There is no Trash for pictures: a removed one is gone for good. Confirm with the user ' +
      'first.',
    inputSchema: deleteImageShape(file),
    outputSchema: deleteImageOutput,
  }),
});
