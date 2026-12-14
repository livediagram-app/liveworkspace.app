// Brand kits in the shared UI (liveworkspace/docs/specs/003-accounts/brand-kit.md "Where people edit it"): the editor
// and its view, the sources it reads and saves through, and the logo fitting.
export { BrandKitEditor, readHex } from './BrandKitEditor';
export { BrandKitPreview, BrandKitView } from './BrandKitView';
export { brandKitPath, requestBrandKitSource, type BrandKitSource } from './brand-kit-source';
export {
  browserLogoCodec,
  fitLogo,
  fitWithin,
  LOGO_BOX,
  LogoError,
  type LogoCodec,
  type LogoPicture,
} from './fit-logo';
