// The rules of a page with a video or an embed (docs/specs/030-site/video-and-embeds.md "The states", "Layouts"), sent
// only to one that draws one. In the site's own Style: its accent, its ink, its corners and faces. The script marks
// what plays (`data-on`), what is starting (`data-busy`) and that the page may play in place (`data-media="here"` on
// the document), so what a page without it shows is right as it stands.
import { BREAKPOINT_MAX_WIDTH } from './types';

export function mediaRules(
  R: string,
  container: string,
  options: { motion: boolean; editor?: boolean },
): string[] {
  const phone = `@container ${container} (max-width: ${BREAKPOINT_MAX_WIDTH.phone}px)`;
  const tablet = `@container ${container} (max-width: ${BREAKPOINT_MAX_WIDTH.tablet}px)`;
  // On a page that plays in place (never a sandboxed one) the label names the film rather than where it opens.
  const here = `[data-media="here"] ${R}`;
  const ring = 'outline:3px solid var(--ls-accent);outline-offset:3px';
  return [
    // --- The still and its press ---
    `${R} .ls-md-still{position:absolute;inset:0;overflow:hidden;background:var(--ls-surface)}`,
    `${R} .ls-md-still>svg,${R} .ls-md-still>img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:var(--ls-fit,cover)}`,
    `${R} .ls-md-go{position:absolute;inset:0;display:grid;place-items:center;color:#fff;text-decoration:none;border-radius:inherit;cursor:pointer}`,
    `${R} .ls-md-go:focus-visible,${R} .ls-emb-go:focus-visible{outline:3px solid var(--ls-accent);outline-offset:-6px;box-shadow:inset 0 0 0 9px var(--ls-background)}`,
    `${R} .ls-md-disc{position:relative;display:grid;place-items:center;width:clamp(48px,12cqi,76px);height:clamp(48px,12cqi,76px);border-radius:50%;background:var(--ls-accent);color:var(--ls-accent-ink);box-shadow:0 8px 28px rgb(0 0 0 / .28);transition:transform var(--ls-hover) var(--ls-ease)}`,
    `${R} .ls-md-disc>svg{width:42%;height:42%}`,
    `${R} .ls-md-tag{position:absolute;left:12px;bottom:12px;max-width:calc(100% - 24px);padding:5px 10px;border-radius:var(--ls-r-sm);background:rgb(12 12 14 / .78);color:#fff;font:600 13px/1.4 var(--ls-body-font);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`,
    `${R} .ls-md-arrow{display:inline-block;width:1em;height:1em;margin-inline-start:.35em;vertical-align:-.12em}`,
    `${R} .ls-md-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`,
    `${R} .ls-md:not([data-own]) .ls-md-here{display:none}${here} .ls-md .ls-md-go[data-v] .ls-md-here{display:inline}${here} .ls-md-go[data-v] .ls-md-away,${here} .ls-emb-go[data-v] .ls-md-away{display:none}`,
    // --- Starting, playing, gone ---
    `${R} .ls-md-disc::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:3px solid transparent}`,
    `${R} [data-busy] .ls-md-disc::after{border-top-color:var(--ls-accent);border-right-color:var(--ls-accent)}`,
    `${R} [data-on]>.ls-md-go,${R} [data-on]>.ls-md-still,${R} [data-on]>.ls-emb-go,${R} [data-on]>.ls-emb-wait{visibility:hidden}`,
    `.ls-md-play{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}.ls-emb-box>.ls-md-play{background:#fff}[data-busy]>.ls-md-play{opacity:0;pointer-events:none}`,
    `${R} .ls-md-gone{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:20px;text-align:center;background:var(--ls-surface);color:var(--ls-muted);font-size:15px}`,
    `${R} .ls-md-gone>b{color:var(--ls-text);font-weight:600}`,
    // --- A layout's looks ---
    `${R} .ls-md-row{--ls-hover:0ms}${R} .ls-md-row .ls-md-disc,${R} .ls-md-card .ls-md-disc{width:40px;height:40px}${R} .ls-md-row .ls-md-tag{display:none}`,
    `${R} .ls-over{display:grid!important;grid-template-columns:100%!important;place-items:center;color:#fff}${R} .ls-over>*{grid-area:1/1;z-index:1;pointer-events:none}${R} .ls-over>:is(.ls-md,.ls-emb){z-index:0;pointer-events:auto;width:100%}`,
    `${R} .ls-over .ls-btn{pointer-events:auto}${R} .ls-over:has(>[data-on])>:not(.ls-md),${R} .ls-over:has(>.ls-md>.ls-md-gone) .ls-icon{display:none!important}${R} .ls-over .ls-md-gone{justify-content:flex-end;background:#141417;color:rgb(255 255 255 / .8)}${R} .ls-over .ls-md-gone>b{color:#fff}`,
    // Over a film's still, or the plain picture of one not chosen yet, which has nothing to press.
    `${R} .ls-over>.ls-img:not(.ls-md){position:relative;z-index:0}${R} .ls-over:not(:has(>.ls-md)) .ls-icon{display:none!important}`,
    `${R} .ls-over>.ls-img:not(.ls-md)::after,${R} .ls-md-wash>.ls-md-still::after{content:"";position:absolute;inset:0;background:linear-gradient(rgb(8 8 10 / .5),rgb(8 8 10 / .66))}`,
    `${R} .ls-md-wash>.ls-md-go>.ls-md-disc{display:none}${R} .ls-md-wash>.ls-md-go>.ls-md-tag{inset-inline:0;bottom:20px;width:fit-content;margin-inline:auto}${R} .ls-over .ls-icon{width:clamp(64px,8cqi,96px);height:clamp(64px,8cqi,96px);border-radius:50%;background:var(--ls-accent);color:var(--ls-accent-ink);box-shadow:0 8px 28px rgb(0 0 0 / .28)}${R} .ls-over .ls-icon>svg{width:40%;height:40%;fill:currentColor}`,
    // --- Embeds ---
    `${R} .ls-emb{display:flex;flex-direction:column;overflow:hidden;min-width:0;border:1px solid var(--ls-border);background:var(--ls-background);color:var(--ls-text)}`,
    `${R} .ls-emb-box{position:relative;overflow:hidden;width:100%;background:var(--ls-surface);aspect-ratio:var(--ls-ar,16 / 10);height:var(--ls-mh,auto)}`,
    `${R} .ls-emb-go{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;text-align:center;text-decoration:none;color:var(--ls-text);background:color-mix(in srgb,var(--ls-background) 72%,transparent);cursor:pointer}`,
    `${R} .ls-emb-go>.ls-btn{pointer-events:none}`,
    `${R} .ls-emb-ck{padding:4px 12px;border-radius:var(--ls-r-sm);background:var(--ls-background);font-size:14px;line-height:1.45;color:var(--ls-text)}`,
    `${R} .ls-emb-cover .ls-md-still>*{filter:blur(10px);transform:scale(1.08)}${R} .ls-emb-card .ls-emb-go{background:none;justify-content:flex-end;align-items:flex-start}`,
    `${R} .ls-emb-bar{display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 14px;border-top:1px solid var(--ls-border);font-size:14px;line-height:1.35}`,
    `${R} .ls-emb-bar>svg{flex:none;width:16px;height:16px;color:var(--ls-muted)}`,
    `${R} .ls-emb-bar>b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}`,
    `${R} .ls-emb-bar>span{flex:none;color:var(--ls-muted)}${R} .ls-emb-live::before{content:"";display:inline-block;width:8px;height:8px;margin-inline-end:6px;border-radius:50%;background:var(--ls-accent)}`,
    `${R} .ls-emb-bar>a{flex:none;margin-inline-start:auto;padding-block:6px;font-weight:600;text-decoration:none;white-space:nowrap}${R} .ls-emb-bar>a:hover{text-decoration:underline;text-underline-offset:3px}`,
    `${R} :is(.ls-emb-bar,.ls-emb-own)>a:focus-visible,${R} .ls-lc:focus-visible,${R} .ls-md-ch:focus-visible{${ring}}`,
    `${R} .ls-emb-column{border:0;background:none;gap:14px;overflow:visible}${R} .ls-emb-column>.ls-emb-box{border:1px solid var(--ls-border);border-radius:var(--ls-r)}${R} .ls-emb-own{text-align:center;font-size:15px}`,
    `${R} .ls-emb-top{display:flex;align-items:center;gap:7px;padding:11px 14px;border-bottom:1px solid var(--ls-border);background:var(--ls-surface)}${R} .ls-emb-top>i{width:10px;height:10px;border-radius:50%;background:var(--ls-border)}`,
    `${R} .ls-emb-top>span{flex:1;min-width:0;max-width:420px;min-height:26px;margin-inline:auto;padding:4px 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:999px;background:var(--ls-background);color:var(--ls-muted);font-size:13px;line-height:18px;text-align:center}`,
    // Our own file as it loads in place: grey blocks, and no cover to press.
    `${R} .ls-emb-wait{display:none}${here} [data-soon] .ls-emb-wait{position:absolute;inset:0;display:grid;grid-template:28px 1fr/1fr 2fr;gap:14px;padding:18px;background:var(--ls-surface)}${here} [data-soon] .ls-emb-go{display:none}`,
    `${R} .ls-emb-wait>i{border-radius:var(--ls-r-sm);background:var(--ls-border)}${R} .ls-emb-wait>i:first-child{grid-column:1/-1;width:40%}`,
    // --- A link card ---
    `${R} .ls-lc{display:flex;align-items:stretch;overflow:hidden;min-width:0;border:1px solid var(--ls-border);background:var(--ls-background);color:var(--ls-text);text-decoration:none;aspect-ratio:auto!important}`,
    `${R} .ls-lc-pic{position:relative;flex:0 0 36%;min-height:160px}${R} .ls-lc-words{display:flex;flex-direction:column;justify-content:center;gap:6px;min-width:0;padding:20px;font-size:15px;line-height:1.5}`,
    `${R} .ls-lc-words>b{font-size:18px;line-height:1.3}${R} .ls-lc-words>small{font-size:14px;color:var(--ls-muted)}${R} .ls-lc:hover b{text-decoration:underline;text-underline-offset:3px}`,
    `${phone}{${R} .ls-lc{flex-direction:column}${R} .ls-lc-pic{flex:none;min-height:0;aspect-ratio:16/9}${R} .ls-emb-box{min-height:var(--ls-mh,420px)}${R} .ls-emb-card>.ls-emb-box{min-height:0}${R} .ls-emb-bar{flex-wrap:wrap}}`,
    // --- Chapters and tabs ---
    // Times and numbers down a list keep one width, so the titles beside them line up.
    `${R} .ls-stack>.ls-text:first-child:has(+.ls-stack){font-variant-numeric:tabular-nums}`,
    `${R} .ls-md-row-of{position:relative}${R} .ls-md-ch{position:absolute;inset:0;border-radius:var(--ls-r-sm)}${R} .ls-md-row-of:hover>:not(.ls-md-ch){color:var(--ls-text)}${R} .ls-md-ch:hover{background:color-mix(in srgb,var(--ls-text) 6%,transparent)}`,
    `${R} .ls-md-tabs{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}${R} .ls-md-tabs>button{min-height:44px;padding:10px 20px;border:1px solid var(--ls-border);border-radius:999px;background:var(--ls-background);color:var(--ls-text);font:600 15px/1.3 var(--ls-body-font);cursor:pointer}`,
    `${R} .ls-md-tabs>button[aria-selected=true]{border-color:var(--ls-accent);background:var(--ls-accent);color:var(--ls-accent-ink)}${R} .ls-md-tabs>button:focus-visible{${ring}}${R} .ls-md-tabbed>[hidden],${R} .ls-md-tabbed>[role=tabpanel]>.ls-text:first-child{display:none!important}`,
    ...(options.editor
      ? []
      : [
          // Open over the page: the browser's own modal, the player as large as the window lets it be.
          `.ls-md-big{width:min(1200px,calc(100vw - 32px));max-width:none;padding:0;border:0;border-radius:12px;background:#0c0c0e;color:#fff;overflow:hidden}.ls-md-big::backdrop{background:rgb(0 0 0 / .72)}.ls-md-big>div{position:relative;aspect-ratio:var(--ls-big,16/9);max-height:calc(100dvh - 96px);width:100%}`,
          `.ls-md-big>button{display:block;min-height:44px;margin-inline-start:auto;padding:8px 18px;border:0;background:none;color:inherit;font:600 15px/1.4 system-ui,sans-serif;cursor:pointer}.ls-md-big>button:focus-visible{outline:3px solid #fff;outline-offset:-4px}`,
        ]),
    `${tablet}{${R} .ls-emb-top>span{max-width:none}}`,
    ...(options.motion
      ? [
          `@media (prefers-reduced-motion: no-preference){${R} .ls-md-go:hover .ls-md-disc{transform:scale(1.06)}${R} .ls-md-go:active .ls-md-disc{transform:scale(.97)}}`,
        ]
      : []),
    `@media (prefers-reduced-motion: no-preference){${R} [data-busy] .ls-md-disc::after{animation:ls-md-turn 900ms linear infinite}}`,
    `@keyframes ls-md-turn{to{transform:rotate(1turn)}}`,
  ];
}
