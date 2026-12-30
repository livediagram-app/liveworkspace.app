// Per-card mini illustrations for the feature grids.
//
// Each export is a small, self-contained, animated mock of the editor surface its card describes
// (pages on the canvas, presence avatars, floating panels). Motion is pure CSS (fa-* classes and
// keyframes in app/feature-art/*.css) so it survives the static export with no JS and settles under
// prefers-reduced-motion.
//
// The scenes live in ./feature-art/*, one file per subject; shared primitives (Frame and the colour
// constants) live in ./feature-art/shared. This barrel re-exports them so callers keep importing
// from '@/components/FeatureArt'.
export * from './feature-art/together';
export * from './feature-art/reach';
// livesites's own: pages and breakpoints, Style, the Section Library, connected content and publishing.
export * from './feature-art/site-builder';
export * from './feature-art/theme-studio';
export * from './feature-art/sections';
export * from './feature-art/connected';
export * from './feature-art/publishing';
// Shared with livedesign (@liveworkspace/marketing-site): the cards whose pictures are the same work under each product's words.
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
