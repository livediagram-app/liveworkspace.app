import * as THREE from 'three';
import { expect, it } from 'vitest';
import { sharedMaterial, watchSharedMaterials } from './shared-materials';

// docs/specs/008-canvas/3d-engine.md "The scene's GPU memory": three.js has each renderer listen for the `dispose` of
// every material it draws, and that listener holds the renderer.
function renderer(material: THREE.Material) {
  const onDispose = () => {};
  const draw = () => material.addEventListener('dispose', onDispose);
  const r = { render: draw, compile: draw } as unknown as THREE.WebGLRenderer;
  return {
    r,
    letGo: watchSharedMaterials(r),
    holds: () => material.hasEventListener('dispose', onDispose),
  };
}
const drawOne = (r: THREE.WebGLRenderer) => r.render(new THREE.Scene(), new THREE.Camera());

it('takes a renderer off the shared materials it drew, and leaves another one on them', () => {
  const material = sharedMaterial(new THREE.MeshBasicMaterial());
  const scene = renderer(material);
  const portraits = renderer(material);
  drawOne(scene.r);
  void portraits.r.compile(new THREE.Scene(), new THREE.Camera());
  expect(scene.holds() && portraits.holds()).toBe(true);
  portraits.letGo();
  expect(portraits.holds()).toBe(false);
  expect(scene.holds()).toBe(true);
});

it('leaves a material that is not shared to its own dispose', () => {
  const material = new THREE.MeshBasicMaterial();
  const scene = renderer(material);
  drawOne(scene.r);
  scene.letGo();
  expect(scene.holds()).toBe(true);
});
