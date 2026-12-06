// The overlay's place on the page (extension.md "Accessibility and look"): one host element at the document's
// root, reset with all:initial and stacked over everything, holding a CLOSED shadow root so the page's styles and
// scripts can't reach in and ours can't leak out.
import { createRoot, type Root } from 'react-dom/client';
import css from '../../styles/base.css?inline';
import { shadowCss } from './styles';

export const HOST_TAG = 'liveworkspace-overlay';

// The page sees our keys as the host's; stop them there so a site's own shortcuts ("s" to search, "j" to move)
// don't fire while the person types in the bar.
const KEPT_IN = [
  'keydown',
  'keyup',
  'keypress',
  'input',
  'beforeinput',
  'paste',
  'copy',
  'cut',
  'wheel',
] as const;

export type Mounted = {
  host: HTMLElement;
  root: Root;
  container: HTMLElement;
  show: () => void;
  hide: () => void;
  hidden: (on: boolean) => void;
};

export function mountOverlay(doc: Document = document): Mounted {
  const host = doc.createElement(HOST_TAG);
  host.style.cssText =
    'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = doc.createElement('style');
  style.textContent = shadowCss(css);
  const container = doc.createElement('div');
  shadow.append(style, container);
  for (const type of KEPT_IN) host.addEventListener(type, (e) => e.stopPropagation());
  const root = createRoot(container);
  return {
    host,
    root,
    container,
    show: () => {
      if (!host.isConnected) doc.documentElement.append(host);
    },
    hide: () => host.remove(),
    // Out of the picture while Capture takes its shot, without unmounting what it holds.
    hidden: (on) => {
      host.style.visibility = on ? 'hidden' : 'visible';
    },
  };
}
