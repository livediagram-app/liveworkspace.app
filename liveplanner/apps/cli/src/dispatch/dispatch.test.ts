import { describe, expect, it } from 'vitest';
import { verbById, type Verb } from '@liveplanner/agent-verbs';
import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { fieldsOf } from '@liveworkspace/cli-kit/fields';
import { parseVerbArgs } from '@liveworkspace/cli-kit/parse-verb-args';
import { describeDispatch } from '@liveworkspace/cli-kit/testing/suites/dispatch';
import { PRODUCT } from '../product';
import { route } from './route';

// A command line into a verb and its input (docs/specs/015-api/blueprints/cli.md "One command" steps 1 and 2): the
// suite every product CLI runs, over this CLI's verbs.
describeDispatch({
  product: PRODUCT,
  item: 'project',
  arg: 'project',
  alias: { word: 'el', resource: 'element' },
  view: { other: 'comments', switch: 'style', says: 'outline: add style attributes' },
  route,
  verbById,
});

const verb = (id: string): Verb => verbById(id)!;
const parse = (v: Verb, words: readonly string[]) => parseVerbArgs(PRODUCT.name, v, words);

describe('this CLI’s own verbs', () => {
  it('refuses `doc`, which is no resource here', () => {
    expect(() => route(['doc'])).toThrow(CliError);
  });

  it('read a sheet’s cell and file, and a card’s fields and list flags', () => {
    expect(parse(verb('sheet.set'), ['3f9c', 'Costs', 'A1', '--csv', '-'])).toMatchObject({
      at: 'A1',
      values: [],
      csv: '-',
    });
    const set = verb('item.set');
    expect(fieldsOf(set.input).find((f) => f.key === 'clear')).toMatchObject({ kind: 'list' });
    expect(
      parse(set, ['3f9c', '#4', '--clear', 'labels', '--clear', 'due', '--type', 'bug']),
    ).toEqual({
      project: '3f9c',
      item: '#4',
      fields: [],
      clear: ['labels', 'due'],
      remove: [],
      type: 'bug',
    });
  });

  it('read --no-<flag> as false, so a share link can let guests in again', () => {
    expect(parse(verb('project.share'), ['Auth flow', '--no-require-sign-in'])).toMatchObject({
      project: 'Auth flow',
      requireSignIn: false,
    });
    expect(
      parse(verb('project.create'), ['Batch', '--template', 'kanban', '--no-mark-used']),
    ).toMatchObject({ name: 'Batch', template: 'kanban', markUsed: false });
  });
});
