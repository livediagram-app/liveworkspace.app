import { afterEach, describe, expect, it } from 'vitest';
import { sceneMissing } from './scene-missing';
import { sceneReady, SceneReadyGate } from './scene-ready';

// docs/specs/008-canvas/3d-engine.md "Without WebGL": the Space opens at once.
afterEach(() => {
  sceneMissing.set(false);
  sceneReady.resetForTests();
});

describe('a browser that gives no WebGL', () => {
  it('takes the opening screen down as soon as the 3D layer says so', () => {
    sceneReady.arm();
    expect(sceneReady.state).toBe('waiting');
    sceneMissing.set(true);
    expect(sceneReady.state).toBe('ready');
    expect(sceneReady.result?.reason).toBe('skipped');
  });

  it('never puts it up when the layer said so before the editor armed the gate', () => {
    const gate = new SceneReadyGate();
    gate.giveUp();
    expect(gate.state).toBe('idle');
    gate.arm();
    expect(gate.state).toBe('ready');
  });
});
