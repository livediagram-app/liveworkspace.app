import { describe, expect, it } from 'vitest';
import { canDraw, modelCapability } from './capability';

// liveworkspace/docs/specs/011-workbench/remove-background.md "Devices".

class FakeCanvas {}
const full = {
  OffscreenCanvas: FakeCanvas,
  createImageBitmap: () => {},
  WebAssembly: { validate: () => true },
  navigator: { deviceMemory: 8 },
};

describe('canDraw', () => {
  it('needs OffscreenCanvas and createImageBitmap', () => {
    expect(canDraw(full)).toBe(true);
    expect(canDraw({ ...full, OffscreenCanvas: undefined })).toBe(false);
    expect(canDraw({ ...full, createImageBitmap: undefined })).toBe(false);
  });
});

describe('modelCapability', () => {
  it('is ok with the features and enough memory, or memory unsaid', () => {
    expect(modelCapability(full)).toBe('ok');
    expect(modelCapability({ ...full, navigator: {} })).toBe('ok');
  });

  it('names the missing features', () => {
    expect(modelCapability({ ...full, OffscreenCanvas: undefined })).toBe('no-features');
    expect(modelCapability({ ...full, WebAssembly: undefined })).toBe('no-features');
    expect(modelCapability({ ...full, WebAssembly: { validate: () => false } })).toBe(
      'no-features',
    );
    expect(
      modelCapability({
        ...full,
        WebAssembly: {
          validate: () => {
            throw new Error('no');
          },
        },
      }),
    ).toBe('no-features');
  });

  it('names a device short of memory', () => {
    expect(modelCapability({ ...full, navigator: { deviceMemory: 2 } })).toBe('low-memory');
  });

  it("reads this runtime's real WebAssembly: Node has SIMD", () => {
    expect(modelCapability({ ...full, WebAssembly: globalThis.WebAssembly })).toBe('ok');
  });
});
