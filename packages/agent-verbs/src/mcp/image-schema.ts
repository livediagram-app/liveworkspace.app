// The gallery tools' input and output shapes (docs/specs/015-api/mcp-server.md §4.5b to §4.5d): list_images, the
// caller's image gallery, so an image element's imageId names a picture the user uploaded; upload_image, a picture
// added to it; delete_image, pictures removed from it.
import { z } from 'zod';
import { CONTACT_SHEET_MAX, IMAGE_LIST_MAX_LIMIT } from '../images/gallery';
import {
  SVG_DEFAULT_SIZE,
  SVG_MAX_SIZE,
  SVG_MIN_SIZE,
} from '@liveworkspace/agent-pictures/svg-limits';
import { IMAGE_REMOVE_MAX } from '../images/remove';

/** How a product's image tools name the file a picture is for: their argument, as its other tools', and the word. */
export type FileArg<A extends string = string> = { arg: A; noun: string };

const fileShape = <A extends string>({ arg }: FileArg<A>, description: string) =>
  ({ [arg]: z.string().optional().describe(description) }) as Record<A, z.ZodOptional<z.ZodString>>;

const teamId = (description: string) => ({ teamId: z.string().optional().describe(description) });

export const listImagesShape = <A extends string>(file: FileArg<A>) => ({
  ...fileShape(file, `A ${file.noun}: also list its space’s own pictures.`),
  ...teamId('A space’s id: list its pictures alone.'),
  query: z.string().optional().describe('Only images whose name holds this text.'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(IMAGE_LIST_MAX_LIMIT)
    .optional()
    .describe('At most this many (default 20).'),
  image: z
    .boolean()
    .optional()
    .describe(
      `Also attach a contact sheet: one picture of the listed images (the first ${CONTACT_SHEET_MAX}), each above its place and name.`,
    ),
});

// One picture as the gallery tools answer it.
const galleryImage = {
  id: z.string().describe('What an image element’s imageId takes.'),
  name: z.string().describe('The uploaded file’s name.'),
  width: z.number().describe('Its width in pixels.'),
  height: z.number().describe('Its height in pixels.'),
  size: z.number().describe('Its size in bytes.'),
  uploadedAt: z.string().describe('When it was uploaded, ISO 8601.'),
  gallery: z.string().optional().describe('The gallery it is in: a space’s name, or My Work.'),
  teamId: z.string().optional().describe('That space’s id.'),
};

export const listImagesOutput = {
  images: z.array(z.object(galleryImage)).describe('Newest first.'),
  more: z.number().describe('How many more match beyond the limit.'),
};

// The picture itself, as liveplanner's upload_image takes it too, beside its plan.
export const uploadImageFields = {
  data: z
    .string()
    .optional()
    .describe(
      'The picture’s bytes as base64, or as a data: URL (data:image/png;base64,...); an SVG may be its own text (<svg ...). Give data or url, not both.',
    ),
  url: z
    .string()
    .optional()
    .describe('A public https URL of the picture itself, which the server fetches.'),
  name: z
    .string()
    .optional()
    .describe(
      'The name the gallery lists it by, such as "Q3 revenue chart.png". Default: the URL’s file name.',
    ),
  size: z
    .number()
    .int()
    .min(SVG_MIN_SIZE)
    .max(SVG_MAX_SIZE)
    .optional()
    .describe(`For an SVG: its PNG’s longest side in pixels. Default ${SVG_DEFAULT_SIZE}.`),
};

export const uploadImageShape = <A extends string>(file: FileArg<A>) => ({
  ...fileShape(
    file,
    `The ${file.noun} the picture is for: it goes to that ${file.noun}’s space. Default: My Work.`,
  ),
  ...uploadImageFields,
});

export const uploadImageOutput = {
  ...galleryImage,
  deduped: z
    .boolean()
    .describe(
      'true when the gallery already held these bytes: the answer is that image, unchanged.',
    ),
  note: z
    .string()
    .optional()
    .describe(
      'For an SVG: how it was drawn, any font swapped and any part left out. Tell the person.',
    ),
};

export const deleteImageShape = <A extends string>(file: FileArg<A>) => ({
  ...fileShape(file, `A ${file.noun}: remove its space’s pictures, not the user’s own.`),
  ...teamId('A space’s id: the same.'),
  imageIds: z
    .array(z.string())
    .min(1)
    .max(IMAGE_REMOVE_MAX)
    .describe(`The pictures to remove, by id from list_images (1 to ${IMAGE_REMOVE_MAX}).`),
  force: z
    .boolean()
    .optional()
    .describe('true: remove a picture even while items place it. Default: it is kept.'),
});

const imageUse = z.object({
  id: z.string().describe('The item’s id.'),
  name: z.string().describe('The item’s name.'),
  app: z.string().describe('The app it is in.'),
});

export const deleteImageOutput = {
  results: z
    .array(
      z.object({
        id: z.string().describe('The image id asked for.'),
        outcome: z
          .enum(['deleted', 'in_use', 'not_found', 'failed'])
          .describe(
            'in_use: kept, as usedIn or reason says (force removes it). not_found: not in that gallery. failed: call again for it.',
          ),
        name: z.string().optional().describe('The picture’s name.'),
        usedIn: z
          .array(imageUse)
          .optional()
          .describe(
            'The items that place it: why it was kept, or, forced, what now shows it broken.',
          ),
        reason: z
          .enum(['library', 'unchecked'])
          .optional()
          .describe(
            'library: a Library item holds it. unchecked: where it is used could not be checked (try again later).',
          ),
      }),
    )
    .describe('One per id asked for, in order.'),
  deleted: z.number().describe('How many were removed.'),
  kept: z.number().describe('How many were not (in use, not found or failed).'),
};
