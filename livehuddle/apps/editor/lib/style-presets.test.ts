import type { Element } from '@livehuddle/document';
import { describe, expect, it } from 'vitest';
import type { ShapeColorPreset } from './themes';
import {
  applyBorderStrokeToEl,
  applyBorderStyleToEl,
  applyColorPresetToEl,
  applyFillColorToEl,
  applyRotationToEl,
  applyShadowToEl,
  applyStrokeColorToEl,
  applyTextColorToEl,
} from './style-presets';

// Minimal element of any type. Cast through unknown since the union
// requires per-type fields the transforms don't read.
const el = (type: string, over: Record<string, unknown> = {}): Element =>
  ({
    id: 'e',
    type,
    ...(type === 'shape' ? { shape: 'focus-button' } : {}),
    ...over,
  }) as unknown as Element;

describe('applyColorPresetToEl', () => {
  const p = {
    id: 'cp',
    fill: '#fill',
    stroke: '#stroke',
    text: '#text',
    borderStroke: 'thick',
    borderStyle: 'dashed',
  } as ShapeColorPreset;

  it('stamps colours + the matching border + the preset id onto a shape', () => {
    expect(applyColorPresetToEl(el('shape'), p)).toMatchObject({
      fillColor: '#fill',
      strokeColor: '#stroke',
      textColor: '#text',
      strokeWidth: 'thick',
      strokeStyle: 'dashed',
      colorPreset: 'cp',
    });
    // Radius is the user's own silhouette choice: never stamped by a preset.
    expect(applyColorPresetToEl(el('shape'), p)).not.toHaveProperty('borderRadius', 'lg');
  });

  it('gives a sticky the paper and the ink, and no border', () => {
    // A note's edge against its peel shadow IS its border: stamping the
    // preset's stroke would draw a hairline box around the paper, so the
    // sticky branch takes two of the five fields and clears any hand-set
    // border with them.
    const applied = applyColorPresetToEl(el('sticky', { strokeColor: '#old' }), p);
    expect(applied).toMatchObject({ fillColor: '#fill', textColor: '#text' });
    expect(applied).toHaveProperty('strokeColor', undefined);
    expect(applied).not.toHaveProperty('strokeWidth');
  });

  it('is a no-op on the types with no preset grid', () => {
    const text = el('text');
    expect(applyColorPresetToEl(text, p)).toBe(text);
  });
});

describe('a stored table', () => {
  const table = () => el('table', { tablePreset: 'table-banded', strokeColor: '#123456' });

  it('keeps every colour and border it stored', () => {
    for (const apply of [
      (t: Element) => applyFillColorToEl(t, '#c'),
      (t: Element) => applyStrokeColorToEl(t, '#c'),
      (t: Element) => applyTextColorToEl(t, '#c'),
      (t: Element) => applyBorderStrokeToEl(t, 'thick'),
      (t: Element) => applyBorderStyleToEl(t, 'dotted'),
    ]) {
      const source = table();
      expect(apply(source)).toBe(source);
    }
  });
});

describe('colour field setters clear the colour-preset binding on shapes', () => {
  it('applyFillColorToEl: shape clears colorPreset; sticky keeps its own; others no-op', () => {
    expect(applyFillColorToEl(el('shape', { colorPreset: 'x' }), '#c')).toMatchObject({
      fillColor: '#c',
      colorPreset: undefined,
    });
    expect(applyFillColorToEl(el('sticky'), '#c')).toMatchObject({ fillColor: '#c' });
    const text = el('text');
    expect(applyFillColorToEl(text, '#c')).toBe(text); // text has no fill
  });

  it('applyStrokeColorToEl: applies to shapes and stickies', () => {
    expect(applyStrokeColorToEl(el('shape', { colorPreset: 'x' }), '#c')).toMatchObject({
      strokeColor: '#c',
      colorPreset: undefined,
    });
    expect(applyStrokeColorToEl(el('sticky'), '#c')).toMatchObject({ strokeColor: '#c' });
    const text = el('text');
    expect(applyStrokeColorToEl(text, '#c')).toBe(text);
  });

  it('applyTextColorToEl: applies to any boxed element', () => {
    expect(applyTextColorToEl(el('shape', { colorPreset: 'x' }), '#c')).toMatchObject({
      textColor: '#c',
      colorPreset: undefined,
    });
    expect(applyTextColorToEl(el('text'), '#c')).toMatchObject({ textColor: '#c' });
    expect(applyTextColorToEl(el('link-card'), '#c')).toMatchObject({ textColor: '#c' });
  });
});

describe('border field setters', () => {
  it('stroke/style apply to shapes only', () => {
    expect(applyBorderStrokeToEl(el('shape'), 'thick')).toMatchObject({ strokeWidth: 'thick' });
    const sticky = el('sticky');
    expect(applyBorderStrokeToEl(sticky, 'thin')).toBe(sticky);
    expect(applyBorderStyleToEl(el('shape'), 'dotted')).toMatchObject({ strokeStyle: 'dotted' });
  });
});

describe('applyRotationToEl', () => {
  it('normalises degrees to 0..359, storing 0 as undefined', () => {
    expect(applyRotationToEl(el('shape'), 90)).toMatchObject({ rotation: 90 });
    expect((applyRotationToEl(el('shape'), 360) as { rotation?: number }).rotation).toBeUndefined();
    expect(applyRotationToEl(el('shape'), -90)).toMatchObject({ rotation: 270 });
    expect(applyRotationToEl(el('shape'), 450)).toMatchObject({ rotation: 90 });
    expect(applyRotationToEl(el('shape'), 90.4)).toMatchObject({ rotation: 90 }); // rounds
  });

  it('is a no-op on furniture, which turns by its facing', () => {
    const chair = el('shape', { shape: 'chair' });
    expect(applyRotationToEl(chair, 45)).toBe(chair);
  });
});

// docs/specs/002-project-scope/blueprints/element-engine.md: a retired element keeps every field it stored, so every
// setter leaves it as it is, whatever the selection around it takes.
describe('a retired element', () => {
  const RETIRED = ['arrow', 'freehand', 'path', 'annotation', 'table', 'video'];
  const preset = {
    id: 'cp',
    fill: '#f',
    stroke: '#s',
    text: '#t',
    borderStroke: 'thin',
    borderStyle: 'solid',
  } as ShapeColorPreset;
  const setters: [string, (e: Element) => Element][] = [
    ['preset', (e) => applyColorPresetToEl(e, preset)],
    ['fill', (e) => applyFillColorToEl(e, '#c')],
    ['stroke', (e) => applyStrokeColorToEl(e, '#c')],
    ['stroke ink', (e) => applyStrokeColorToEl(e, 'ink')],
    ['text', (e) => applyTextColorToEl(e, '#c')],
    ['border', (e) => applyBorderStrokeToEl(e, 'thick')],
    ['pattern', (e) => applyBorderStyleToEl(e, 'dotted')],
    ['shadow', (e) => applyShadowToEl(e, { offsetX: 0, offsetY: 4, blur: 12, opacity: 0.25 })],
    ['rotation', (e) => applyRotationToEl(e, 45)],
  ];

  it('is left exactly as stored by every setter', () => {
    for (const type of RETIRED) {
      const source = el(type, { x: 0, y: 0, width: 160, height: 56, strokeColor: '#123456' });
      for (const [name, set] of setters) expect(set(source), `${type} ${name}`).toBe(source);
    }
  });

  it('includes a shape of a kind livehuddle no longer draws', () => {
    const gone = el('shape', { shape: 'session-button', x: 0, y: 0, width: 160, height: 56 });
    for (const [name, set] of setters) expect(set(gone), name).toBe(gone);
  });
});

describe('applyShadowToEl', () => {
  const shadow = { offsetX: 0, offsetY: 4, blur: 12, opacity: 0.25 };

  it('sets a clamped shadow on the body-drawing boxed types (docs/specs/008-canvas/element-shadows.md)', () => {
    for (const type of ['shape', 'sticky', 'image', 'link-card']) {
      const out = applyShadowToEl(el(type), shadow) as { shadow?: unknown };
      expect(out.shadow, type).toEqual(shadow);
    }
    const wild = applyShadowToEl(el('shape'), { ...shadow, blur: 999 }) as {
      shadow?: { blur: number };
    };
    expect(wild.shadow?.blur).toBe(48);
  });

  it('null clears the field (the None tile)', () => {
    const out = applyShadowToEl(el('shape', { shadow }), null) as { shadow?: unknown };
    expect(out.shadow).toBeUndefined();
  });

  it('no-ops (same reference) on unsupported types', () => {
    for (const type of ['text', 'room-walls']) {
      const source = el(type);
      expect(applyShadowToEl(source, shadow), type).toBe(source);
    }
  });
});

describe('any other colour edit drops a quick-swatch binding (livediagram/docs/specs/008-canvas/quick-style-panel.md)', () => {
  const bound = el('shape', { strokeSwatch: 2, fillSwatch: 4 });

  it('a hand-set background drops the background binding only', () => {
    const next = applyFillColorToEl(bound, '#abcdef');
    expect(next).toMatchObject({ fillColor: '#abcdef', fillSwatch: undefined, strokeSwatch: 2 });
  });

  it('a hand-set stroke drops the stroke binding', () => {
    expect(applyStrokeColorToEl(bound, '#abcdef')).toMatchObject({
      strokeSwatch: undefined,
      fillSwatch: 4,
    });
  });

  it('a preset drops both', () => {
    const next = applyColorPresetToEl(bound, {
      id: 'cp',
      fill: '#f',
      stroke: '#s',
      text: '#t',
      borderStroke: 'thin',
      borderStyle: 'solid',
    } as ShapeColorPreset);
    expect(next).toMatchObject({ strokeSwatch: undefined, fillSwatch: undefined });
  });
});

// docs/specs/007-editor/editor-modes.md "One look": the element menu's Ink swatch stores Ink by
// name; any other colour replaces a stored name.
describe('Ink by name from the colour rows', () => {
  it('stores Ink as the line\u2019s name on a shape', () => {
    for (const type of ['shape']) {
      const out = applyStrokeColorToEl(el(type, { strokeColor: '#ff0000' }), 'ink') as {
        strokeColor?: string;
        penColour?: string;
      };
      expect(out.penColour, type).toBe('ink');
      expect(out.strokeColor, type).toBeUndefined();
    }
  });

  it('stores Ink as the text\u2019s name on a shape, a text box and a note', () => {
    for (const type of ['shape', 'text', 'sticky']) {
      const out = applyTextColorToEl(el(type, { textColor: '#ff0000' }), 'ink') as {
        textColor?: string;
        penTextColour?: string;
      };
      expect(out.penTextColour, type).toBe('ink');
      expect(out.textColor, type).toBeUndefined();
    }
  });

  it('lets a picked colour replace a stored name', () => {
    const line = applyStrokeColorToEl(el('shape', { penColour: 'ink' }), '#00ff00') as {
      penColour?: string;
      strokeColor?: string;
    };
    expect(line.penColour).toBeUndefined();
    expect(line.strokeColor).toBe('#00ff00');
    const text = applyTextColorToEl(el('text', { penTextColour: 'blue' }), '#00ff00') as {
      penTextColour?: string;
    };
    expect(text.penTextColour).toBeUndefined();
  });
});

describe('Ink where no name can be stored', () => {
  it('leaves a note border as it is', () => {
    const note = el('sticky', { strokeColor: '#123456' });
    expect(applyStrokeColorToEl(note, 'ink')).toBe(note);
  });
});
