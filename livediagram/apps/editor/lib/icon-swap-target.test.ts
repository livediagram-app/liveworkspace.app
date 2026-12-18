import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { isIconSwapTarget } from './icon-swap-target';

const icon = {
  id: 'i',
  type: 'shape',
  shape: 'icon',
  iconId: 'folder',
  x: 0,
  y: 0,
  width: 40,
  height: 40,
};

describe('isIconSwapTarget', () => {
  it('takes a standalone icon', () => {
    expect(isIconSwapTarget(icon as Element)).toBe(true);
  });

  it('refuses an icon acting as a shape', () => {
    expect(isIconSwapTarget({ ...icon, iconMode: 'shape' } as Element)).toBe(false);
  });

  it('takes a Technology mark with a stored Shape mode, which it ignores', () => {
    expect(isIconSwapTarget({ ...icon, iconId: 'aws-s3', iconMode: 'shape' } as Element)).toBe(
      true,
    );
  });

  it('refuses other shapes and nothing', () => {
    expect(isIconSwapTarget({ ...icon, shape: 'square' } as Element)).toBe(false);
    expect(isIconSwapTarget(undefined)).toBe(false);
  });
});
