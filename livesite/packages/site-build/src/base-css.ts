// The build's own styles (blueprint site-build.md "CSS"), before the renderer's: the landmarks the build adds are
// layout-neutral, the skip link shows on focus, the visually hidden class and the badge. Colours name the site model's palette variables (`--ls-<role>`), with safe fallbacks.

// The element resets sit in `ls-reset`, declared first so it is the lowest layer: the renderer's own layered rules
// (`ls-base`) win over them, as an unlayered reset would beat every layered rule (an art SVG sized to fill its frame
// would shrink to its own aspect under `height:auto`).
export const BASE_CSS = [
  '@layer ls-reset,ls-base;',
  '@layer ls-reset{*,*::before,*::after{box-sizing:border-box} html{-webkit-text-size-adjust:100%;text-size-adjust:100%} body{margin:0;background:var(--ls-background,#fff);color:var(--ls-text,#111)} img,video{max-width:100%;height:auto}}',
  '.ls-landmark{display:contents}',
  '.ls-hidden{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0}',
  '.ls-skip{position:absolute;left:12px;top:-60px;z-index:100;padding:10px 16px;border-radius:8px;background:var(--ls-text,#111);color:var(--ls-background,#fff);font:600 15px/1.2 system-ui,sans-serif;text-decoration:none;transition:top .15s}',
  '.ls-skip:focus{top:12px}',
  '.ls-badge{margin:0;padding:12px 16px 20px;text-align:center;font:400 12px/1.4 system-ui,sans-serif;color:var(--ls-muted,#666);background:var(--ls-background,#fff)}',
  '.ls-badge a{color:inherit;text-underline-offset:2px}',
  '@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}',
].join('\n');
