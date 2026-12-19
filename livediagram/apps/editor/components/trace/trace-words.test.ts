import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import {
  routeCopyText,
  routeLine,
  routesCappedNote,
  routesSummary,
  shortName,
  traceCopyText,
  traceName,
  traceSummary,
  TRACE_NAME_MAX,
} from './trace-words';

// Trace's words (docs/specs/008-canvas/trace.md "The view", "Routes between two boxes", "Copy as List").

const shape = (label?: string) =>
  ({
    id: 's',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    label,
  }) as Element;

describe('traceName', () => {
  it('names a box by its label on one line', () => {
    expect(traceName(shape('  Payments\n  Service '))).toBe('Payments Service');
  });

  it('names a box with no label by its kind', () => {
    expect(traceName(shape())).toMatch(/\(no label\)$/);
    expect(traceName(shape('   '))).toMatch(/\(no label\)$/);
  });
});

describe('shortName', () => {
  it('keeps a short name and cuts a long one with an ellipsis', () => {
    expect(shortName('Orders')).toBe('Orders');
    const long = 'x'.repeat(TRACE_NAME_MAX + 5);
    expect(shortName(long)).toHaveLength(TRACE_NAME_MAX);
    expect(shortName(long).endsWith('…')).toBe(true);
  });
});

describe('traceSummary', () => {
  it('says what a box affects', () => {
    expect(traceSummary('Payments', 'downstream', 0, 7)).toBe('"Payments" affects 7 boxes');
    expect(traceSummary('Payments', 'downstream', 0, 1)).toBe('"Payments" affects 1 box');
    expect(traceSummary('Payments', 'downstream', 0, 0)).toBe('Nothing depends on "Payments"');
  });

  it('says what a box depends on', () => {
    expect(traceSummary('Payments', 'upstream', 3, 0)).toBe('"Payments" depends on 3 boxes');
    expect(traceSummary('Payments', 'upstream', 0, 0)).toBe('"Payments" depends on nothing');
  });

  it('says both', () => {
    expect(traceSummary('Payments', 'both', 3, 7)).toBe(
      '"Payments" depends on 3 boxes and affects 7',
    );
    expect(traceSummary('Payments', 'both', 0, 2)).toBe(
      '"Payments" depends on nothing and affects 2',
    );
    expect(traceSummary('Payments', 'both', 1, 0)).toBe(
      '"Payments" depends on 1 box and affects nothing',
    );
    expect(traceSummary('Payments', 'both', 0, 0)).toBe('"Payments" has no arrows to other boxes');
  });
});

describe('routesSummary', () => {
  it('counts the routes forward, shortest first when there are several', () => {
    expect(routesSummary('Web', 'Payments', 'forward', 3)).toBe(
      '3 routes from "Web" to "Payments", shortest first',
    );
    expect(routesSummary('Web', 'Payments', 'forward', 1)).toBe('1 route from "Web" to "Payments"');
  });

  it('says when the routes run back', () => {
    expect(routesSummary('Web', 'Payments', 'back', 2)).toBe(
      'Nothing runs from "Web" to "Payments". 2 routes run back.',
    );
    expect(routesSummary('Web', 'Payments', 'back', 1)).toBe(
      'Nothing runs from "Web" to "Payments". 1 route runs back.',
    );
  });

  it('says when there is none', () => {
    expect(routesSummary('Web', 'Payments', 'none', 0)).toBe(
      'No route between "Web" and "Payments"',
    );
  });

  it('notes a capped list', () => {
    expect(routesCappedNote(20)).toBe('Showing the first 20 routes.');
  });
});

describe('copied text', () => {
  const names: Record<string, string> = { p: 'Payments', o: 'Orders', l: 'Ledger', w: 'Web' };
  const nameOf = (id: string) => names[id]!;

  it('lists what a box affects with each box’s steps', () => {
    expect(
      traceCopyText(
        'p',
        'downstream',
        [],
        [
          { id: 'o', steps: 1 },
          { id: 'l', steps: 2 },
        ],
        nameOf,
      ),
    ).toBe('"Payments" affects 2 boxes:\n- Orders (1 step)\n- Ledger (2 steps)');
  });

  it('lists what a box depends on, and just the line with nothing', () => {
    expect(traceCopyText('p', 'upstream', [{ id: 'w', steps: 1 }], [], nameOf)).toBe(
      '"Payments" depends on 1 box:\n- Web (1 step)',
    );
    expect(traceCopyText('p', 'upstream', [], [], nameOf)).toBe('"Payments" depends on nothing');
  });

  it('groups both', () => {
    expect(
      traceCopyText('p', 'both', [{ id: 'w', steps: 1 }], [{ id: 'o', steps: 1 }], nameOf),
    ).toBe(
      '"Payments" depends on 1 box and affects 1\n\nDepends on 1 box:\n- Web (1 step)\n\nAffects 1 box:\n- Orders (1 step)',
    );
    expect(traceCopyText('p', 'both', [], [], nameOf)).toBe(
      '"Payments" has no arrows to other boxes',
    );
  });

  it('copies a route', () => {
    expect(routeLine(['Web', 'Payments'])).toBe('Web → Payments');
    expect(routeCopyText({ boxIds: ['w', 'p', 'l'], arrowIds: [], steps: 2 }, nameOf)).toBe(
      'Route from "Web" to "Ledger": Web → Payments → Ledger',
    );
  });
});
