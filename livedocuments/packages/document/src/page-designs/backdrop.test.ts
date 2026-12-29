import { describe, expect, it } from 'vitest';
import { switchThemeElements } from '@liveworkspace/element-model/theme-graph';
import { getBuiltInTheme } from '@liveworkspace/element-model/themes';
import { elementValidationIssue } from '../validate';
import { ELEMENT_FIELD_NAMES } from '../element-fields';
import type { Element, Tab } from '../index';
import { layOutPages, pagesOf, type Page } from '../page';
import { backdropOf, isTextBackdrop } from '../text-backdrop';
import { anyBackdropOn, pinnedPlates, SCRIM_OPACITY, SCRIM_PAD } from './backdrop';
import { pageDesignExportSvg, pageDrawsDesignLayer, pagePinnedPlates } from './export';
import { designGuard } from './guard';
import { designPalette } from './palette';
import { paintPageDesign } from '@liveworkspace/page-designs/render';

// docs/specs/011-theme/page-designs.md "Backdrop per text box": Auto follows the guard, On always, Off never.
const text = (id: string, extra: Record<string, unknown> = {}): Element =>
  ({
    id,
    type: 'text',
    x: 100,
    y: 100,
    width: 400,
    height: 60,
    label: 'Hello',
    ...extra,
  }) as unknown as Element;
const slide = (id: string, extra: Partial<Page> = {}): Page => ({
  id,
  orientation: 'landscape',
  size: 'slide',
  kind: 'slide',
  ...extra,
});
const tabOf = (elements: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements,
  pages: [slide('a'), slide('b', { design: { id: 'none' } })],
  ...extra,
});

const rect = { x: 0, y: 0, width: 960, height: 540 };
const light = designPalette({ elementStroke: '#2563eb' }, {}, false);
const busy = paintPageDesign({
  design: { id: 'split-fields', intensity: 1, calm: 0 },
  palette: light,
  width: 960,
  height: 540,
});
const warn = { ...busy, tuning: { ...busy.tuning, guard: 'warn' as const } };
// A pale text that fails on the busy design, and a dark one that reads.
const pale = { textColor: '#93c5fd' };
const dark = { textColor: '#0f172a' };

describe('text backdrop field', () => {
  it('reads a pin on a text alone, Auto as undefined', () => {
    expect(backdropOf(text('t', { backdrop: 'on' }))).toBe('on');
    expect(backdropOf(text('t', { backdrop: 'off' }))).toBe('off');
    expect(backdropOf(text('t'))).toBeUndefined();
    expect(backdropOf(text('t', { backdrop: 'auto' }))).toBeUndefined();
    expect(backdropOf({ type: 'shape', backdrop: 'on' })).toBeUndefined();
    expect(isTextBackdrop('on')).toBe(true);
    expect(isTextBackdrop('maybe')).toBe(false);
  });

  it('is a stored text field, validated, and an old text without it is valid', () => {
    expect(ELEMENT_FIELD_NAMES.text).toContain('backdrop');
    expect(elementValidationIssue(text('t'))).toBeNull();
    expect(elementValidationIssue(text('t', { backdrop: 'on' }))).toBeNull();
    expect(elementValidationIssue(text('t', { backdrop: 'off' }))).toBeNull();
    expect(elementValidationIssue(text('t', { backdrop: 'sometimes' }))).toMatchObject({
      field: 'backdrop',
    });
  });

  it('survives a theme switch', () => {
    const [el] = switchThemeElements(
      [text('t', { backdrop: 'off', textColor: '#0f172a' })] as never,
      getBuiltInTheme('default'),
      getBuiltInTheme('ocean'),
    ) as unknown as Element[];
    expect(backdropOf(el!)).toBe('off');
  });
});

describe('designGuard with backdrops', () => {
  it('Auto behaves as before: a plate where the text fails, none where it reads', () => {
    const out = designGuard(busy, rect, [text('p', pale), text('d', dark)]);
    expect(out.failing).toEqual(['p']);
    expect(out.plated).toEqual(['p']);
    expect(out.waived).toEqual([]);
    expect(out.scrims).toHaveLength(1);
  });

  it('On lays the plate even on a text that reads, in warn mode and with an opaque fill, uncounted', () => {
    for (const d of [busy, warn]) {
      const out = designGuard(d, rect, [
        text('d', { ...dark, backdrop: 'on' }),
        text('f', { ...pale, fillColor: '#ffffff', backdrop: 'on' }),
      ]);
      expect(out.plated).toEqual(['d', 'f']);
      expect(out.failing).toEqual([]);
      expect(out.scrims[0]).toEqual({
        x: 100 - SCRIM_PAD,
        y: 100 - SCRIM_PAD,
        width: 400 + SCRIM_PAD * 2,
        height: 60 + SCRIM_PAD * 2,
        fill: light.base,
        opacity: SCRIM_OPACITY,
      });
    }
  });

  it('Off never lays one and is waived, not failing, in either mode', () => {
    for (const d of [busy, warn]) {
      const out = designGuard(d, rect, [text('p', { ...pale, backdrop: 'off' })]);
      expect(out).toEqual({ scrims: [], failing: [], plated: [], waived: ['p'] });
    }
    // A text pinned Off that reads is simply passed.
    expect(designGuard(busy, rect, [text('d', { ...dark, backdrop: 'off' })]).waived).toEqual([]);
  });

  it('On draws nothing for a text with no words or off the page', () => {
    const out = designGuard(busy, rect, [
      text('e', { label: ' ', backdrop: 'on' }),
      text('o', { x: 2000, backdrop: 'on' }),
    ]);
    expect(out.scrims).toEqual([]);
  });
});

describe('pinned plates without a design', () => {
  it('finds a pinned On text in one pass', () => {
    expect(anyBackdropOn([text('a'), text('b', { backdrop: 'off' })])).toBe(false);
    expect(anyBackdropOn([text('a'), text('b', { backdrop: 'on' })])).toBe(true);
  });

  it('plates each text pinned On on the page, in the page tone', () => {
    const out = pinnedPlates(
      rect,
      [text('on', { backdrop: 'on' }), text('auto'), text('off', { backdrop: 'off' })],
      '#0f172a',
    );
    expect(out.plated).toEqual(['on']);
    expect(out.scrims).toEqual([
      expect.objectContaining({ fill: '#0f172a', opacity: SCRIM_OPACITY }),
    ]);
  });
});

describe('backdrop in exports', () => {
  it('draws a pinned plate on a page with no design and on a page that opts out', () => {
    const t = tabOf([text('t', { backdrop: 'on' })]);
    const [a] = layOutPages(pagesOf(t));
    const svg = pageDesignExportSvg(t, a!);
    expect(svg).toContain(`translate(${a!.rect.x} ${a!.rect.y})`);
    expect(svg).toContain(`fill-opacity="${SCRIM_OPACITY}"`);
    expect(svg).toContain('fill="#ffffff"');
    expect(pagePinnedPlates(t, a!)).toHaveLength(1);
    expect(pageDrawsDesignLayer(t, a!)).toBe(true);
  });

  it('draws nothing for an untouched tab with no design, as before', () => {
    const t = tabOf([text('t'), text('u', { backdrop: 'off' })]);
    const [a, b] = layOutPages(pagesOf(t));
    expect(pageDesignExportSvg(t, a!)).toBe('');
    expect(pageDesignExportSvg(t, b!)).toBe('');
    expect(pageDrawsDesignLayer(t, a!)).toBe(false);
  });

  it('a text on the second page plates that page alone, and an opt-out page under a tab design keeps it', () => {
    const t = tabOf([], { pageDesign: { id: 'aurora' } });
    const [, b] = layOutPages(pagesOf(t));
    const onB = {
      ...t,
      elements: [text('t', { x: b!.rect.x + 100, y: b!.rect.y + 100, backdrop: 'on' })],
    };
    const [a2, b2] = layOutPages(pagesOf(onB));
    expect(pageDesignExportSvg(onB, b2!)).toContain('fill-opacity');
    expect(pageDesignExportSvg(onB, a2!)).not.toContain(`fill-opacity="${SCRIM_OPACITY}"`);
  });

  it('a page with a design draws the pinned plate with it, and Off removes the guard’s', () => {
    const designed = (backdrop?: string) =>
      tabOf([text('t', { ...pale, ...(backdrop ? { backdrop } : {}) })], {
        pageDesign: { id: 'split-fields', intensity: 1, calm: 0 },
      });
    const [a] = layOutPages(pagesOf(designed()));
    const plates = (svg: string) => svg.split(`fill-opacity="${SCRIM_OPACITY}"`).length - 1;
    expect(plates(pageDesignExportSvg(designed(), a!))).toBe(1);
    expect(plates(pageDesignExportSvg(designed('on'), a!))).toBe(1);
    expect(plates(pageDesignExportSvg(designed('off'), a!))).toBe(0);
  });
});
