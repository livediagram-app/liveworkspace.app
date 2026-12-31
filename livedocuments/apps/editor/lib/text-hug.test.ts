import { describeTextHug } from '@liveworkspace/editor-suites/text-hug-suite';
import { createText, TEXT_SCALE_MAX, TEXT_SCALE_MIN } from '@livedocuments/document';
import {
  hugCommittedText,
  hugResizedText,
  hugsText,
  hugTextSize,
  TEXT_HUG_MAX_WIDTH,
  textHugPadding,
  textHugPaddingCss,
} from '@liveworkspace/document-editor/lib/text-hug';

describeTextHug({
  createText,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  hugCommittedText,
  hugResizedText,
  hugsText,
  hugTextSize,
  TEXT_HUG_MAX_WIDTH,
  textHugPadding,
  textHugPaddingCss,
});
