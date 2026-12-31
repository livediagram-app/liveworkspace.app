// The rules every editor's source is held to (@liveworkspace/style-guards), over livepeople's own screens. The shared
// workbench is checked by the packages that own it.
import { fileURLToPath } from 'node:url';
import { checkAriaLabelRoles } from '@liveworkspace/style-guards/aria-label-roles';
import { checkClippedDescenders } from '@liveworkspace/style-guards/clipped-descenders';
import { checkCommitUpdaterFlags } from '@liveworkspace/style-guards/commit-updater-flags';
import { checkComposingKeys } from '@liveworkspace/style-guards/composing-keys';
import { checkCountBadges } from '@liveworkspace/style-guards/count-badges';
import { checkDynamicBoundaries } from '@liveworkspace/style-guards/dynamic-boundary';
import { checkLabelContrast } from '@liveworkspace/style-guards/label-contrast';
import { checkMotionBudget } from '@liveworkspace/style-guards/motion-budget';
import { checkOpticalAlignment, formatViolations } from '@liveworkspace/style-guards/optical-guard';
import { checkSourceIsText } from '@liveworkspace/style-guards/source-is-text';
import {
  checkTailwindScanSafety,
  tailwindScannedFiles,
} from '@liveworkspace/style-guards/tailwind-scan-safety';
import {
  checkTouchTargets,
  formatTouchTargetViolations,
} from '@liveworkspace/style-guards/touch-target-guard';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('.', import.meta.url));
const dirs = ['app', 'components', 'hooks', 'lib'];
const full = dirs.map((dir) => `${root}${dir}`);

describe('livepeople’s screens keep the shared rules', () => {
  it('names only what has a role', () => {
    expect(checkAriaLabelRoles({ root, dirs: full })).toEqual([]);
  });
  it('clips no descenders', () => {
    expect(checkClippedDescenders({ root, dirs })).toEqual([]);
  });
  it('decides before it commits', () => {
    expect(checkCommitUpdaterFlags({ root, dirs })).toEqual([]);
  });
  it('leaves Enter and Escape to a composing input method', () => {
    expect(checkComposingKeys({ root, dirs }, new Set())).toEqual([]);
  });
  it('puts no count in brackets', () => {
    expect(checkCountBadges({ root, dirs })).toEqual([]);
  });
  it('gives each dynamic import its own boundary', () => {
    expect(checkDynamicBoundaries({ root, dirs: full })).toEqual([]);
  });
  it('keeps small labels readable', () => {
    expect(checkLabelContrast({ root, dirs })).toEqual([]);
  });
  it('keeps every movement within the budget', () => {
    expect(checkMotionBudget({ root, canvasStylesheets: [] })).toEqual([]);
  });
  it('centres no bare text in a circle or pill', () => {
    expect(formatViolations(checkOpticalAlignment({ root }))).toBe('');
  });
  it('is text', () => {
    expect(checkSourceIsText({ root, dirs: full })).toEqual([]);
  });
  it('holds no placeholder class Tailwind would compile', () => {
    const files = tailwindScannedFiles(full);
    expect(files.length).toBeGreaterThan(80);
    expect(checkTailwindScanSafety({ root, files })).toEqual([]);
  });
  it('positions every control with a touch pad', () => {
    expect(formatTouchTargetViolations(checkTouchTargets({ root }))).toBe('');
  });
});
