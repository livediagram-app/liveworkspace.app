// The links script's looks, inside its closed shadow roots (extension.md "Accessibility and look"): the apps' slate
// ink and system type, light or dark, with the Main design's card and chip.
const FONT = `ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`;

/** A badge's host: an inline box one icon wide, sitting on the text's line. */
export const BADGE_HOST =
  'all:initial;display:inline-block;position:relative;width:max(12px,1em);height:max(12px,1em);margin:0 0 0 .25em;vertical-align:-.15em;line-height:0;';

export const BADGE_CSS = `
:host{all:initial}
.mark{display:block;width:100%!important;height:100%!important}
.mark svg{display:block;width:100%;height:100%}
.dot{position:absolute;right:-2px;bottom:-2px;width:7px;height:7px;border-radius:50%;background:#10b981;box-shadow:0 0 0 1.5px #fff}
`;

/** The card's and chip's layer: fixed over the page, above it, taking no room in it. */
export const LAYER_HOST =
  'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;';

export const LAYER_CSS = `
:host{all:initial}
*{box-sizing:border-box}
.card,.chip{font:13px/1.4 ${FONT};-webkit-font-smoothing:antialiased;color:#0f172a}
.mark{display:inline-block;flex-shrink:0}
.mark svg{display:block;width:100%;height:100%}
button{font:inherit;cursor:pointer}
button:focus-visible{outline:2px solid #0f172a;outline-offset:2px}

.card{position:fixed;width:380px;max-width:calc(100vw - 16px);background:#fff;border-radius:14px;overflow:hidden;
  box-shadow:0 0 0 1px rgba(15,23,42,.08),0 28px 56px -14px rgba(15,23,42,.4);animation:rise 160ms cubic-bezier(.2,.8,.2,1)}
.preview{position:relative;height:190px;background:#f1f5f9;border-bottom:1px solid #f1f5f9;display:flex;align-items:center;justify-content:center}
.preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top}
.preview.empty{height:120px}
.shimmer{position:absolute;inset:0;background:#e2e8f0;animation:shimmer 1.4s ease-in-out infinite}
.body{padding:14px 16px 16px}
.head{display:flex;align-items:center;gap:10px}
.titles{flex:1;min-width:0}
.title{font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sub{font-size:12px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.here{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#047857;white-space:nowrap}
.here i{width:8px;height:8px;border-radius:50%;background:#10b981}
.rows{margin-top:12px;display:flex;flex-direction:column;gap:8px;font-size:12px;color:#334155}
.row{display:flex;align-items:center;gap:8px}
.av{width:20px;height:20px;border-radius:50%;color:#fff;font-size:8px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.count{background:#f1f5f9;color:#334155;font-size:10px}
.note{margin-top:10px;font-size:13px;color:#334155}
.actions{display:flex;gap:8px;margin-top:14px}
.btn{flex:1;height:36px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:13px;font-weight:600;white-space:nowrap;padding:0 10px}
.btn:hover{background:#f8fafc}
.btn.primary{border:0;background:#0f172a;color:#fff}
.btn.primary:hover{background:#1e293b}
.line{height:10px;border-radius:5px;background:#e2e8f0;animation:shimmer 1.4s ease-in-out infinite}

.chip{position:fixed;display:flex;align-items:center;gap:8px;background:#0f172a;color:#fff;border-radius:10px;padding:6px 6px 6px 10px;
  font-size:13px;font-weight:500;box-shadow:0 10px 24px rgba(15,23,42,.3);animation:rise 160ms cubic-bezier(.2,.8,.2,1);white-space:nowrap}
.chip .btn{flex:none;height:28px;border:0;border-radius:7px;font-size:12px;background:#334155;color:#fff}
.chip .btn:hover{background:#475569}
.chip .btn.primary{background:#fff;color:#0f172a}
.chip .btn.primary:hover{background:#e2e8f0}
.chip .btn:focus-visible{outline-color:#fff}
.chip .btn[disabled]{opacity:.6;cursor:default}

.dark .card{background:#0f172a;color:#f1f5f9;box-shadow:0 0 0 1px rgba(148,163,184,.25),0 28px 56px -14px rgba(0,0,0,.7)}
.dark .preview{background:#1e293b;border-bottom-color:#1e293b}
.dark .shimmer,.dark .line{background:#334155}
.dark .sub{color:#94a3b8}
.dark .here{color:#34d399}
.dark .rows,.dark .note{color:#cbd5e1}
.dark .count{background:#1e293b;color:#cbd5e1}
.dark .btn{background:#0f172a;border-color:#475569;color:#f1f5f9}
.dark .btn:hover{background:#1e293b}
.dark .btn.primary{background:#f1f5f9;color:#0f172a}
.dark .btn.primary:hover{background:#fff}
.dark button:focus-visible{outline-color:#e2e8f0}
.dark .chip{background:#f1f5f9;color:#0f172a;box-shadow:0 10px 24px rgba(0,0,0,.5)}
.dark .chip .btn{background:#cbd5e1;color:#0f172a}
.dark .chip .btn:hover{background:#94a3b8}
.dark .chip .btn.primary{background:#0f172a;color:#fff}
.dark .chip .btn:focus-visible{outline-color:#0f172a}

@keyframes shimmer{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes rise{from{opacity:0;transform:translateY(6px) scale(.985)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.card,.chip,.shimmer,.line{animation:none}}
`;
