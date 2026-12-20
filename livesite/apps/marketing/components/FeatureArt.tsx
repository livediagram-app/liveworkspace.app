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
export * from './feature-art/sharing';
export * from './feature-art/foundations';
// Undo and redo, on this product's own surface.
export * from './feature-art/reach';
// Pages (docs/specs/007-editor/pages-mode.md): pages, backgrounds, export.
// Site pages in their device frames.
export * from './feature-art/site-pages';
export * from './feature-art/prototype';
export * from './feature-art/wireframe-more';
// Keeping and handing over the work, and what travels between apps.
export * from './feature-art/history';
export * from './feature-art/library';
// The other apps: Ask AI, Send to Plan, Start a Call Here and Connect a File.
export * from './feature-art/other-apps';
// livesite's own: pages and breakpoints, Theme Studio, the Section Library, connected content and publishing.
export * from './feature-art/site-builder';
export * from './feature-art/theme-studio';
export * from './feature-art/sections';
export * from './feature-art/connected';
export * from './feature-art/publishing';
