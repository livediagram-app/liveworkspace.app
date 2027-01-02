import { JOB_ROLES } from '@livemanage/templates/roles';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { suggest, unlessSaid, type Suggestion } from './suggest';

const of = (...names: string[]): Suggestion[] => names.map((name) => ({ key: name, name }));
const names = (found: readonly Suggestion[]) => found.map(({ name }) => name);
const ROLES: Suggestion[] = JOB_ROLES.map((role) => ({ key: role.name, ...role }));
const roles = (typed: string) => names(suggest([ROLES], typed));

describe('matching', () => {
  it('finds any word of a role, however it is cased', () => {
    for (const typed of ['eng', 'ENG'])
      expect(roles(typed)).toEqual(
        expect.arrayContaining(['Software Engineer', 'Engineering Manager']),
      );
  });
  it('narrows with each letter', () => {
    const counts = ['h', 'ho', 'hot', 'hotel r'].map((typed) => roles(typed).length);
    expect(counts).toEqual(counts.toSorted((a, b) => b - a));
    expect(roles('hotel r')[0]).toBe('Hotel Receptionist');
  });
  it('takes several words in any order', () => {
    expect(roles('man sales').slice(0, 2)).toEqual(['Sales Manager', 'Area Sales Manager']);
    expect(roles('sales man')[0]).toBe('Sales Manager');
  });
  it.each([
    ['front desk', 'Hotel Receptionist'],
    ['nurse', 'Registered Nurse'],
    ['elementary', 'Primary School Teacher'],
    ['real estate', 'Estate Agent'],
    ['attorney', 'Lawyer'],
    ['waitress', 'Server'],
    ['r&d', 'Research Scientist'],
    ['front-end', 'Front End Developer'],
    ['rep', 'Sales Representative'],
  ])('finds %s as %s', (typed, role) => {
    expect(roles(typed)).toContain(role);
  });
  it('sets accents aside on both sides', () => {
    expect(names(suggest([of('Maître d’')], 'maitre'))).toEqual(['Maître d’']);
    expect(names(suggest([of('Cafe Owner')], 'café'))).toEqual(['Cafe Owner']);
  });
  it('finds nothing for words in no role, or for marks alone, and never reads one as a pattern', () => {
    expect(roles('zzz')).toEqual([]);
    expect(roles('.*')).toEqual([]);
    expect(roles('(')).toEqual([]);
    expect(roles('sales.*')).toEqual(roles('sales'));
  });
});

describe('the order', () => {
  it('puts a name that starts with it first, then a word, then its other words, then the rest', () => {
    const list: Suggestion[] = [
      ...of('Recruiter', 'Head of IT', 'IT Manager', 'Auditor'),
      { key: 'x', name: 'Web Developer', words: 'it' },
    ];
    expect(names(suggest([list], 'it'))).toEqual([
      'IT Manager',
      'Head of IT',
      'Web Developer',
      'Auditor',
      'Recruiter',
    ]);
  });
  it('gives their own before the list, each once', () => {
    const own = of('Night Sales Lead', 'sales manager');
    expect(names(suggest([own, of('Sales Manager', 'Sales Director')], 'sales'))).toEqual([
      'sales manager',
      'Night Sales Lead',
      'Sales Director',
    ]);
  });
  it('leaves them as they come before anything is typed', () => {
    expect(names(suggest([of('B'), of('C', 'A', 'B')], ' '))).toEqual(['B', 'C', 'A']);
  });
});

it('offers nothing when all that is left is what the field says', () => {
  expect(unlessSaid(of('Chef'), 'Chef ')).toEqual([]);
  expect(unlessSaid(of('Chef'), 'chef')).toHaveLength(1);
  expect(unlessSaid(of('Chef', 'Head Chef'), 'Chef')).toHaveLength(2);
});

it('matches a long line against the whole list within a frame', () => {
  const line = Array.from({ length: 66 }, (_, i) => `e${i % 10}`)
    .join(' ')
    .slice(0, 200);
  const worst = `${'e '.repeat(99)}ng`;
  suggest([ROLES], 'warm');
  expect(cpuLeastMsOf(() => void suggest([ROLES], line))).toBeLessThan(cpuBudgetMs(8));
  expect(cpuLeastMsOf(() => void suggest([ROLES], worst))).toBeLessThan(cpuBudgetMs(8));
});
