// A section's own look in an agent's content (docs/specs/024-agents/site-for-agents.md "fill_section"): how its pictures
// sit in their frames, and where a Features section's details sit. Kept through every layout, as the Design panel's
// choices are; and one picture's own choice.
import {
  BG_FOCI,
  FEATURE_DETAILS,
  PICTURE_SHAPES_OFFERED,
  PICTURE_SHOWS,
  type BgFocus,
  type FeatureDetails,
  type PictureShow,
  type WorkPictureSize,
  type PicturesLook,
} from '@livesites/design/site';
import { isRecord } from '@livesites/design';
import type { FrameContent, SectionLook } from '@livesites/templates/site';
import { SiteRefused } from './refused';

const refuse = (message: string) => new SiteRefused('invalid_change', message);

function oneOf<T extends string>(list: readonly T[], v: unknown, field: string): T | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string' && (list as readonly string[]).includes(v)) return v as T;
  throw refuse(`${field} takes ${list.join(', ')}.`);
}

/** Showcase's sizes by the names the panel gives them; their px are taken too. */
const SIZE_NAMES: Readonly<Record<string, WorkPictureSize>> = {
  small: 480,
  medium: 720,
  large: 960,
  full: 'full',
};

function sizeOf(v: unknown): WorkPictureSize | undefined {
  if (v === undefined || v === null) return undefined;
  const named =
    typeof v === 'string' ? SIZE_NAMES[v] : Object.values(SIZE_NAMES).find((s) => s === v);
  if (named) return named;
  throw refuse('content.pictures.size takes small (480 px), medium (720), large (960) or full.');
}

/** A frame's shape: `auto` is the layout's own, held as absent. */
const shapeOf = (v: unknown, field: string) => oneOf(['auto', ...PICTURE_SHAPES_OFFERED], v, field);

function picturesOf(v: unknown): PicturesLook | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isRecord(v)) throw refuse('content.pictures is { show, shape, size }.');
  const show = oneOf<PictureShow>(PICTURE_SHOWS, v.show, 'content.pictures.show');
  const shape = shapeOf(v.shape, 'content.pictures.shape');
  const size = sizeOf(v.size);
  return {
    ...(show ? { show } : {}),
    // Undefined, not left out: it takes away the shape the section had.
    ...(shape ? { shape: shape === 'auto' ? undefined : shape } : {}),
    ...(size ? { size } : {}),
  };
}

/** The look `content` gives, or undefined for none. */
export function lookOf(content: Record<string, unknown>): SectionLook | undefined {
  const details = oneOf<FeatureDetails>(FEATURE_DETAILS, content.details, 'content.details');
  const pictures = picturesOf(content.pictures);
  return details || pictures
    ? { ...(details ? { details } : {}), ...(pictures ? { pictures } : {}) }
    : undefined;
}

/** One picture's own choice: how it shows, the part kept (`keep`) and its frame's shape. */
export function frameGiven(v: Record<string, unknown>, field: string): FrameContent {
  const show = oneOf<PictureShow>(PICTURE_SHOWS, v.show, `${field}.show`);
  const focus = oneOf<BgFocus>(BG_FOCI, v.keep, `${field}.keep`);
  const shape = shapeOf(v.shape, `${field}.shape`);
  return {
    ...(show ? { show } : {}),
    ...(focus ? { focus } : {}),
    ...(shape && shape !== 'auto' ? { shape } : {}),
  };
}
