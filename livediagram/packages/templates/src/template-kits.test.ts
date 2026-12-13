// What a Workshop template shows on top of its drawing (docs/specs/008-canvas/canvas-and-palette.md "What a template
// shows"): on a board that lacks them, the Timer and Vote it runs on.
import { describe, expect, it } from 'vitest';
import { createShape, createText, type Element } from '@livediagram/document';
import { buildTemplate } from './build-template';
import { TEMPLATE_CONTENT_LAYER_ID, templateLayers } from './template-layers';
import { templateEditorMode } from './template-modes';
import { templateKit } from './template-kits';
import { KIT_GAP, kitPlace, sessionKit, withSessionKit } from './template-session-kit';
import { TEMPLATES, type TemplateKind } from './templates';

const tools = (els: readonly Element[]) =>
  els.flatMap((e) =>
    e.type === 'shape' && e.shape === 'session-button' ? [e.session?.tool ?? 'timer'] : [],
  );
const kinds = TEMPLATES.map((t) => t.kind);
const BLANKS: readonly TemplateKind[] = ['blank', 'whiteboard', 'blank-session'];

describe('template kits', () => {
  it('gives the blanks no kit', () => {
    for (const kind of BLANKS) expect(templateKit(kind), kind).toBeNull();
  });

  it.each(kinds.filter((k) => templateKit(k)))(
    'runs %s as a Workshop with its timer, and its vote where it has one',
    (kind) => {
      const kit = templateKit(kind)!;
      expect(templateEditorMode(kind)).toBe('workshop');
      const has = tools(buildTemplate(kind, 0, 0));
      expect(has).toContain('timer');
      if (kit.dots) expect(has).toContain('vote');
      // Never a second Timer or Vote beside the board's own.
      expect(has.filter((t) => t === 'timer')).toHaveLength(1);
      expect(has.filter((t) => t === 'vote').length).toBeLessThanOrEqual(1);
    },
  );
});

describe('sessionKit', () => {
  const kit = { minutes: 10, timer: 'Ten minutes to write.', dots: 3, vote: 'Three dots each.' };

  // A tall board: the kit fits best beside it.
  const tall = { left: 0, top: 20, right: 500, bottom: 900 };
  // A wide, short board: a column would widen it, so the kit goes under it.
  const wide = { left: 0, top: 20, right: 1600, bottom: 620 };

  it('stands right of a tall board, adding only the tools it lacks', () => {
    const both = sessionKit(kit, tall, new Set());
    expect(both[0]).toMatchObject({ label: 'Run the session', x: 500 + KIT_GAP, y: 20 });
    expect(tools(both)).toEqual(['timer', 'vote']);
    expect(tools(sessionKit(kit, tall, new Set(['timer'])))).toEqual(['vote']);
    expect(sessionKit(kit, tall, new Set(['timer', 'vote']))).toEqual([]);
    expect(tools(sessionKit({ minutes: 5, timer: 'Go.' }, tall, new Set()))).toEqual(['timer']);
  });

  it('runs as a row under a wide board, its tools side by side', () => {
    const both = sessionKit(kit, wide, new Set());
    expect(both[0]).toMatchObject({ label: 'Run the session', x: 0, y: 620 + KIT_GAP });
    const buttons = both.filter(
      (el): el is Extract<typeof el, { type: 'shape' }> =>
        el.type === 'shape' && el.shape === 'session-button',
    );
    expect(buttons).toHaveLength(2);
    expect(buttons[0]!.y).toBe(buttons[1]!.y);
    expect(buttons[1]!.x).toBeGreaterThan(buttons[0]!.x);
  });
});

describe('kitPlace', () => {
  it('picks whichever place opens the board larger', () => {
    expect(kitPlace({ left: 0, top: 0, right: 500, bottom: 900 }, 2)).toBe('right');
    expect(kitPlace({ left: 0, top: 0, right: 1600, bottom: 600 }, 2)).toBe('below');
  });
});

describe('withSessionKit', () => {
  it('leaves a template without a kit, and an empty board, as they are', () => {
    const els = [createShape('square', 0, 0)];
    expect(withSessionKit('blank', els)).toBe(els);
    expect(withSessionKit('fishbone', els)).toBe(els);
    expect(withSessionKit('swot', [])).toEqual([]);
  });

  it('counts a session button with no tool set as the Timer it draws', () => {
    const button = { ...createShape('session-button', 0, 0), width: 100, height: 60 } as Element;
    delete (button as { session?: unknown }).session;
    const out = withSessionKit('affinity-map', [button]);
    expect(tools(out).filter((t) => t === 'timer')).toHaveLength(1);
  });

  it('puts the kit on the content layer of a layered template only', () => {
    const board = [{ ...createText(0, 0), label: 'Board', width: 300, height: 40 }];
    for (const kind of kinds.filter((k) => templateKit(k))) {
      const out = withSessionKit(kind, board);
      const added = out.slice(1);
      expect(added.length, kind).toBeGreaterThan(0);
      for (const el of added) {
        expect(el.layerId, kind).toBe(templateLayers(kind) ? TEMPLATE_CONTENT_LAYER_ID : undefined);
      }
    }
  });
});
