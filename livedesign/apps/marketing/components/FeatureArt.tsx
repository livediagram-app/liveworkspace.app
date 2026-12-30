// Per-card mini illustrations for the feature grids.
//
// Each export is a small, self-contained, animated mock of the editor surface its card describes
// (pages on the canvas, presence avatars, floating panels). Motion is pure CSS (fa-* classes and
// keyframes in app/feature-art/*.css) so it survives the static export with no JS and settles under
// prefers-reduced-motion.
//
// The scenes live in ./feature-art/*, one file per subject; shared primitives (Frame and the colour
// constants) are @liveworkspace/marketing-site's feature-art/shared. This barrel re-exports them so callers keep importing
// from '@/components/FeatureArt'.
export * from './feature-art/canvas';
export * from './feature-art/together';
export * from './feature-art/sharing';
// Undo and redo, on this product's own surface.
export * from './feature-art/undo';
export * from './feature-art/reach';
export * from './feature-art/versatility-more';
// Pages (docs/specs/007-editor/pages-mode.md): pages, backgrounds, export.
export * from './feature-art/pages';
export * from './feature-art/pages-export';
export * from './feature-art/pages-more';
// Logo and wireframe pages.
export * from './feature-art/logo';
export * from './feature-art/logo-more';
// Photo pages (docs/specs/031-photo/photo-pages.md).
export * from './feature-art/photo';
export * from './feature-art/photo-sizes';
// 3D model pages (docs/specs/032-model/model-pages.md).
export * from './feature-art/model';
// Keeping and handing over the work, and what travels between apps.
export * from './feature-art/library';
export * from './feature-art/automations';
// The other apps: Ask AI, Send to Plan, Start a Call Here and Connect a File.
export * from './feature-art/other-apps';
// Shared with livesites (@liveworkspace/marketing-site): the cards whose pictures are the same work under each product's words.
export {
  AssignedActionsArt,
  CommentsArt,
  RealtimeArt,
} from '@liveworkspace/marketing-site/components/feature-art/together';
export * from '@liveworkspace/marketing-site/components/feature-art/sharing';
export * from '@liveworkspace/marketing-site/components/feature-art/history';
export { LibraryArt } from '@liveworkspace/marketing-site/components/feature-art/library';
export {
  AskAiArt,
  CallHereArt,
  SendToPlanArt,
} from '@liveworkspace/marketing-site/components/feature-art/other-apps';
export * from '@liveworkspace/marketing-site/components/feature-art/wireframes';
export * from '@liveworkspace/marketing-site/components/feature-art/prototype';
export * from '@liveworkspace/marketing-site/components/feature-art/developers';
