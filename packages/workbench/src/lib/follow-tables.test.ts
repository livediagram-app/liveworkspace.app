import { describe, expect, it } from 'vitest';
import { matchGrids } from '@liveworkspace/element-model/table-tracks';
import { followTables } from './follow-tables';

// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables".

const table = (id: string, ...rows: string[]) => ({
  id,
  type: 'table',
  cells: rows.map((r) => [r]),
});
const box = { id: 'b', type: 'shape' };
const tab = (id: string, ...elements: object[]) => ({ id, elements });

describe('followTables', () => {
  it('follows a table into the next state of its tab, wherever both stand', () => {
    // Two steps, so that only what was followed can tell: read in one, nothing moved.
    const [a, b, c] = [table('t', 'x', 'y'), table('t', 'y', 'x'), table('t', 'y', 'z')];
    followTables([tab('1', a, box), tab('2')], [tab('2'), tab('1', box, b)]);
    followTables([tab('1', b)], [tab('1', c)]);
    expect(matchGrids(c, a).rows).toEqual([1, 0]);
  });

  it('leaves alone what is no table, new, or no list of tabs', () => {
    const t = table('t', 'x');
    const same = [tab('1', t)];
    followTables(same, same);
    followTables({}, same);
    followTables(same, {});
    followTables([{ id: '1' }], same);
    followTables(same, [{ id: '1' }]);
    followTables([], same);
    followTables(same, [{ ...same[0]! }]);
    followTables([tab('1', { ...box, id: 't' })], same);
    followTables([tab('1')], same);
    followTables(same, [tab('1', t, { id: 'n', type: 'table' })]);
    expect(matchGrids(t, t).rows).toEqual([0]);
  });
});
