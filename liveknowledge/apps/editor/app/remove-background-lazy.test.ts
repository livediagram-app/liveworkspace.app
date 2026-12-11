// Remove Background's model never enters liveknowledge's first load
// (liveworkspace/docs/specs/011-workbench/remove-background.md "Performance"). The worker, ONNX Runtime and the model
// are reached only through @liveworkspace/workbench's hook, which imports them dynamically when Remove Background is
// pressed; nothing in this editor imports them statically.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { heavyStaticImports } from '@liveworkspace/workbench/lib/remove-background/lazy-guard';

describe('Remove Background in liveknowledge’s first load', () => {
  it('has no static import of the worker, ONNX Runtime or the model', () => {
    expect(
      heavyStaticImports(join(__dirname, '..'), ['app', 'components', 'hooks', 'lib']),
    ).toEqual([]);
  });
});
