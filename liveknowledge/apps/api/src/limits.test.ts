import { fileURLToPath } from 'node:url';
import { describeLimits } from '@liveworkspace/api-core/testing/limits-suite';
import { MAX_IMAGE_MB } from '@liveknowledge/api-schema';
import { MAX_BODY_BYTES, MAX_IMAGE_BYTES, bodyExceedsCap, declaredBodyBytes } from './limits';

// The body and image caps, and the prose that quotes the image cap.
describeLimits({
  MAX_IMAGE_MB,
  MAX_BODY_BYTES,
  MAX_IMAGE_BYTES,
  bodyExceedsCap,
  declaredBodyBytes,
  root: fileURLToPath(new URL('../../..', import.meta.url).href),
  helpArticle: 'palette/tools/images',
});
