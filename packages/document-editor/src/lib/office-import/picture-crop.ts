// A picture's own crop in a Word or PowerPoint file (docs/specs/020-import-export/office-import.md; the element's crop
// is docs/specs/009-elements/picture-crop-and-mask.md): the `a:srcRect` beside its `a:blip`.

import { cleanImageCrop } from '@liveworkspace/document-model';
import { child, intAttr, type XmlElement } from '@liveworkspace/office-files/xml';
import type { OfficePicture } from './docx';

/** What a picture's `p:blipFill` or `pic:blipFill` crops it to: nothing when it is shown whole. */
export function pictureCropOf(
  blipFill: XmlElement | undefined,
): Pick<OfficePicture, 'crop' | 'cropped'> {
  const crop = child(blipFill, 'a:srcRect');
  if (!crop || !['l', 't', 'r', 'b'].some((k) => (intAttr(crop, k) ?? 0) !== 0)) return {};
  // Its edges are thousandths of a percent of the picture, cut off each side (a negative one pads, which a crop
  // cannot hold, so it is read as none).
  const cut = (k: string) => Math.max(0, intAttr(crop, k) ?? 0) / 100000;
  const kept = cleanImageCrop({
    x: cut('l'),
    y: cut('t'),
    width: 1 - cut('l') - cut('r'),
    height: 1 - cut('t') - cut('b'),
  });
  return { cropped: true, ...(kept ? { crop: kept } : {}) };
}
