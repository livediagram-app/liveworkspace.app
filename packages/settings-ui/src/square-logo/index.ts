// The shared square logo (liveworkspace/docs/specs/003-accounts/accounts.md "The team's logo", organisations.md "The
// organisation's logo"): the logo as every surface draws it, and its upload's crop step.
export { SquareLogo, SquareLogoOr, SQUARE_LOGO_LOOK, type SquareLogoSize } from './SquareLogo';
export { CHECKERBOARD, CROP_STAGE, CropPreview, SquareLogoCropper } from './SquareLogoCropper';
export {
  analyseLogo,
  contrastProblem,
  DARK_SURFACE,
  PLAIN_LOOK,
  readLook,
  sampledColour,
  startingFill,
  WHITE,
  type LogoLook,
} from './look';
export {
  canvasDraw,
  centredCrop,
  clampCrop,
  drawRect,
  encodeSquareLogo,
  fitZoom,
  LEAST_FIT,
  logoFileProblem,
  MAX_ZOOM,
  minZoom,
  moveCrop,
  paddedCrop,
  paddingOf,
  PADDINGS,
  scaleOf,
  zoomCrop,
  type Crop,
  type CropPicture,
  type LogoFill,
  type PaddingId,
  type SquareDraw,
} from './crop';
// The browser's picture decoding, shared with the brand kit's logos (an SVG with no size of its own gets one).
export { browserLogoCodec } from '../brand-kit/fit-logo';
