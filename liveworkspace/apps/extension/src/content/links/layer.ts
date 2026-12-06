// One fixed layer over the page for the hover card and the paste chip: made on first use, in a closed shadow root.
import { shadowHost } from './dom';
import { LAYER_CSS, LAYER_HOST } from './style';

export type Layer = {
  host: HTMLElement;
  root: ShadowRoot;
  frame: HTMLElement;
  setScheme: (scheme: 'light' | 'dark') => void;
  remove: () => void;
};

export function createLayer(): Layer {
  const { host, root } = shadowHost('lw-links-layer', LAYER_CSS, LAYER_HOST);
  const frame = document.createElement('div');
  root.append(frame);
  let added = false;
  return {
    host,
    root,
    get frame() {
      if (!added) {
        document.documentElement.append(host);
        added = true;
      }
      return frame;
    },
    setScheme: (scheme) => frame.classList.toggle('dark', scheme === 'dark'),
    remove: () => host.remove(),
  };
}
