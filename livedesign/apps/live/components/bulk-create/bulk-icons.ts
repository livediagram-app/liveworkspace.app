// Bulk Create's small glyphs: a field's kind in its row, Preview's stepper and a phone's peek. Lucide geometry.
import {
  lucideChevronLeft,
  lucideChevronRight,
  lucideChevronUp,
  lucideEye,
  lucideImage,
  lucideSquare,
  lucideStickyNote,
  lucideType,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';

export const FieldTextIcon = /* @__PURE__ */ lucideGlyph(lucideType, 14);
export const FieldPictureIcon = /* @__PURE__ */ lucideGlyph(lucideImage, 14);
export const FieldShapeIcon = /* @__PURE__ */ lucideGlyph(lucideSquare, 14);
export const FieldStickyIcon = /* @__PURE__ */ lucideGlyph(lucideStickyNote, 14);
export const PrevRowIcon = /* @__PURE__ */ lucideGlyph(lucideChevronLeft, 16);
export const NextRowIcon = /* @__PURE__ */ lucideGlyph(lucideChevronRight, 16);
export const ShowOnTemplateIcon = /* @__PURE__ */ lucideGlyph(lucideEye, 16);
export const BackToToolIcon = /* @__PURE__ */ lucideGlyph(lucideChevronUp, 16);
