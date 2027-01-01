import { expect, it } from 'vitest';
import { byTeam } from './PeopleSidebar';

it('puts everyone under their team however it is cased, with no team last', () => {
  const p = (name: string, team: string) =>
    ({ id: name, name, team, href: '', photo: null, colour: 'amber' }) as never;
  expect(
    byTeam([p('Ada', 'Web'), p('Bo', ''), p('Cy', ' web '), p('Di', 'Apps')]).map((g) => [
      g.team,
      g.people.map((x) => x.name),
    ]),
  ).toEqual([
    ['Apps', ['Di']],
    ['Web', ['Ada', 'Cy']],
    ['', ['Bo']],
  ]);
});
