// What this device can do (liveworkspace/docs/specs/011-workbench/remove-background.md "Devices"). The key needs a worker that can
// decode and draw (createImageBitmap, OffscreenCanvas); the model needs that and WebAssembly with SIMD, and at least
// MIN_DEVICE_MEMORY_GB where the browser says how much memory it has. Read inside the worker.

/** `navigator.deviceMemory` below this (GB): too little memory for the model. */
export const MIN_DEVICE_MEMORY_GB = 4;

export type ModelCapability = 'ok' | 'no-features' | 'low-memory';

// The smallest module using a SIMD instruction (wasm-feature-detect's): it validates only where SIMD is supported.
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);

type Scope = {
  WebAssembly?: { validate(bytes: BufferSource): boolean };
  OffscreenCanvas?: unknown;
  createImageBitmap?: unknown;
  navigator?: { deviceMemory?: number };
};

/** Whether the worker can decode and draw a picture: enough for the key. */
export function canDraw(scope: Scope = globalThis as Scope): boolean {
  return (
    typeof scope.OffscreenCanvas === 'function' && typeof scope.createImageBitmap === 'function'
  );
}

/** Whether the model can run here, and if not, why. */
export function modelCapability(scope: Scope = globalThis as Scope): ModelCapability {
  if (!canDraw(scope)) return 'no-features';
  try {
    if (!scope.WebAssembly?.validate(SIMD_PROBE)) return 'no-features';
  } catch {
    return 'no-features';
  }
  const memory = scope.navigator?.deviceMemory;
  if (typeof memory === 'number' && memory < MIN_DEVICE_MEMORY_GB) return 'low-memory';
  return 'ok';
}
