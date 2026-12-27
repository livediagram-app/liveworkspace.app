// Materials kept for the page and drawn by more than one renderer (the scene's, the palette portraits'): a pack's
// parts, a look's tints, a garment's paint. three.js has every renderer listen for a material's `dispose`, and that
// listener holds the whole renderer and its canvas, so one that is disposed stayed in memory as long as the material:
// the page's life. A watched renderer's are taken off as it goes (docs/specs/008-canvas/3d-engine.md "The scene's GPU
// memory"). Disposing the material instead would have the live scene compile its programs again.

import type * as THREE from 'three';

/** One renderer's `dispose` listener on each shared material it has drawn. */
type Held = Map<THREE.Material, Parameters<THREE.Material['addEventListener']>[1]>;

/** The watched renderer drawing or compiling now: a listener added meanwhile is its own. */
let drawing: Held | null = null;

/** Marks a material as kept for the page, whichever renderers draw it. */
export function sharedMaterial<M extends THREE.Material>(m: M): M {
  const add = m.addEventListener.bind(m);
  m.addEventListener = (type, listener) => {
    if (type === 'dispose') drawing?.set(m, listener as never);
    add(type, listener);
  };
  return m;
}

/** Watches a renderer from its making; call the answer as it is disposed, so no shared material holds it. */
export function watchSharedMaterials(
  renderer: Pick<THREE.WebGLRenderer, 'render' | 'compile'>,
): () => void {
  const held: Held = new Map();
  const { render, compile } = renderer;
  const during = <T>(run: () => T): T => {
    const outer = drawing;
    drawing = held;
    try {
      return run();
    } finally {
      drawing = outer;
    }
  };
  renderer.render = (scene, camera) => during(() => render.call(renderer, scene, camera));
  renderer.compile = (...args) => during(() => compile.apply(renderer, args));
  return () => {
    for (const [m, listener] of held) m.removeEventListener('dispose', listener);
    held.clear();
  };
}
