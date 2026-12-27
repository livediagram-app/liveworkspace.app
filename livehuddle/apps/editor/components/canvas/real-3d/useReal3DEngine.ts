// Real 3D's renderer (docs/specs/008-canvas/3d-engine.md): made once on the layer's canvas, with its scene, camera,
// look, outline pass, shader warmup and shared materials, and disposed with the layer.

import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { DEPTH_K } from '@/lib/real-3d/projection';
import { SPACE_3D_PERSPECTIVE_PX } from '@/lib/space-3d/space-3d-camera';
import { createOutlinePass, type OutlinePass } from './outline-pass';
import { laterMaterials, ShaderWarmup } from './shader-warmup';
import { createLook, type Look } from './scene-look';
import { deviceHints, OUTLINE } from './real3d-scene-kit';
import { softwareGpu } from '@/lib/real-3d/adaptive-quality';
import { sceneDrawOff } from '@/lib/real-3d/scene-draw-switch';
import { sceneMissing } from '@/lib/real-3d/scene-missing';
import { onWebGlRestored, releaseWebGl } from '@liveworkspace/workbench/lib/webgl-context';
import { wakeSceneFrames } from './frame-end';
import { watchSharedMaterials } from './shared-materials';

export type Real3DEngine = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  outline: OutlinePass;
  look: Look;
  /** Holds a frame while the programs it needs compile off the main thread (shader-warmup.ts). */
  warmup: ShaderWarmup;
  /** Stand-ins for the materials the scene makes later, compiled with its first frame (shader-warmup.ts). */
  later: THREE.Group;
  /** Drawing in software WebGL (adaptive-quality.ts softwareGpu): the outline pass is the cheap one. */
  software: boolean;
  /** The end-to-end suite's switch (scene-draw-switch.ts): the scene runs but sends no frame to the GPU. */
  drawOff: boolean;
  mats: {
    solid: THREE.MeshLambertMaterial;
    glass: THREE.MeshLambertMaterial;
    line: THREE.LineBasicMaterial;
    shadow: THREE.MeshBasicMaterial;
    figure: THREE.MeshLambertMaterial;
  };
};

/** The renderer, or null in a browser that gives no WebGL (switched off, a blocked driver). */
function rendererOn(opts: THREE.WebGLRendererParameters): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer(opts);
  } catch (err) {
    console.warn('[real-3d] no WebGL', { error: String(err) });
    return null;
  }
}

/** The renderer, once: null until the canvas mounts, after it unmounts, and where there is no WebGL (sceneMissing). */
export function useReal3DEngine(
  canvasRef: RefObject<HTMLCanvasElement | null>,
): RefObject<Real3DEngine | null> {
  const engineRef = useRef<Real3DEngine | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    THREE.ColorManagement.enabled = false;
    const renderer = rendererOn({
      canvas,
      alpha: true,
      // The canvas only ever gets the ink pass's one screen quad (outline-pass.ts), which has no edge to smooth: the
      // scene's own edges are smoothed in the pass's target. A multisampled canvas cost a resolve every frame for nothing.
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!renderer) {
      sceneMissing.set(true);
      return;
    }
    sceneMissing.set(false);
    const letGoOfShared = watchSharedMaterials(renderer);
    // Lost and given back (a driver reset, a laptop waking): a sleeping scene has nothing else to draw it again.
    const offRestored = onWebGlRestored(canvas, () => {
      warmup.touch();
      wakeSceneFrames();
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const scene = new THREE.Scene();
    const software = softwareGpu(deviceHints(renderer));
    const look = createLook(scene, renderer, { software });
    const camera = new THREE.Camera();
    const mats = {
      solid: look.mats.solid,
      glass: look.mats.glass,
      line: new THREE.LineBasicMaterial({ color: OUTLINE, transparent: true, opacity: 0.3 }),
      shadow: new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        // Flat on the floor, seen from its back through the stage's mirrored projection: one side alone never drew.
        side: THREE.DoubleSide,
      }),
      figure: look.mats.figure,
    };
    const outline = createOutlinePass({
      k: DEPTH_K,
      perspective: SPACE_3D_PERSPECTIVE_PX,
      ink: OUTLINE,
      cheap: software,
    });
    const warmup = new ShaderWarmup(renderer);
    const later = laterMaterials();
    engineRef.current = {
      renderer,
      scene,
      camera,
      mats,
      outline,
      look,
      warmup,
      later: later.group,
      software,
      drawOff: sceneDrawOff(),
    };
    return () => {
      later.dispose();
      outline.dispose();
      look.dispose();
      mats.line.dispose();
      mats.shadow.dispose();
      offRestored();
      letGoOfShared();
      releaseWebGl(renderer);
      engineRef.current = null;
    };
  }, [canvasRef]);
  return engineRef;
}
