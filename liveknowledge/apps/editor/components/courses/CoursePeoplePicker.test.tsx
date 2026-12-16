// @vitest-environment jsdom
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { COURSE_PEOPLE_MAX } from '@liveknowledge/api-schema';
import { chromeValue, renderInEditor } from '@/components/ask/test-chrome';
import { CoursePeoplePicker, matching, peopleToList } from './CoursePeoplePicker';

// Chosen People's picker (courses.md "Making a course", "Assigning"; Work Tracker 1872): the team's people, me first,
// filtered by name, any number ticked up to the most, Clear.

const TEAM = [
  { userId: 'u_zoe', name: 'Zoe Park' },
  { userId: 'u_bo', name: 'Bo Chen' },
  { userId: 'u_pending', name: 'Invited Ines', pending: true },
];

function Harness({ start = [] as string[], candidates = [] as { id: string; name: string }[] }) {
  const [chosen, setChosen] = useState<string[]>(start);
  return (
    <>
      <CoursePeoplePicker chosen={chosen} onChange={setChosen} candidates={candidates} />
      <output data-testid="chosen">{chosen.join(',')}</output>
    </>
  );
}

const show = (ui = <Harness />, candidates = TEAM) =>
  renderInEditor(ui, chromeValue('edit', { commentMentions: { candidates } }));

describe('peopleToList', () => {
  it('puts me first, the rest by name, then anyone chosen nobody names', () => {
    const list = peopleToList(
      [
        { id: 'me', name: 'Ada' },
        { id: 'z', name: 'Zed' },
      ],
      [
        { id: 'b', name: 'Bea' },
        { id: 'z', name: 'Zed' },
      ],
      ['gone', 'b'],
      'me',
    );
    expect(list.map((p) => p.name)).toEqual(['Ada', 'Bea', 'Zed', 'Someone']);
  });
});

describe('matching', () => {
  const people = [
    { id: '1', name: 'Bo Chen' },
    { id: '2', name: 'Zoe Park' },
  ];
  it('keeps names holding every word, in any order, ignoring case and spaces', () => {
    expect(matching(people, '  ').map((p) => p.id)).toEqual(['1', '2']);
    expect(matching(people, 'chen BO').map((p) => p.id)).toEqual(['1']);
    expect(matching(people, 'park  z').map((p) => p.id)).toEqual(['2']);
    expect(matching(people, 'nobody')).toEqual([]);
  });
});

describe('CoursePeoplePicker', () => {
  it('lists the team, me first, never someone only invited, and ticks several', async () => {
    show();
    const rows = await screen.findAllByRole('checkbox');
    expect(rows.map((r) => r.textContent)).toEqual([
      'ALAda LovelaceYou',
      'BCBo Chen',
      'ZPZoe Park',
    ]);
    expect(screen.getByText('Tick at least one person.')).toBeTruthy();
    fireEvent.click(rows[1]!);
    fireEvent.click(rows[2]!);
    expect(await screen.findByText('2 chosen')).toBeTruthy();
    expect(screen.getByTestId('chosen').textContent).toBe('u_bo,u_zoe');
    expect(rows[1]!.getAttribute('aria-checked')).toBe('true');
    // Unticking takes them off; Clear takes everyone off.
    fireEvent.click(rows[1]!);
    expect(screen.getByTestId('chosen').textContent).toBe('u_zoe');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(await screen.findByText('Tick at least one person.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  it('filters by name as I type, and says when nobody matches', async () => {
    show();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a person' }), {
      target: { value: 'zoe' },
    });
    expect((await screen.findAllByRole('checkbox')).map((r) => r.textContent)).toEqual([
      'ZPZoe Park',
    ]);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a person' }), {
      target: { value: 'quentin' },
    });
    expect((await screen.findAllByText(/quentin/)).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('names someone chosen from the course’s candidates, so they can be taken off', async () => {
    show(<Harness start={['u_left']} candidates={[{ id: 'u_left', name: 'Lee Left' }]} />);
    const lee = await screen.findByRole('checkbox', { name: /Lee Left/ });
    expect(lee.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(lee);
    expect(screen.getByTestId('chosen').textContent).toBe('');
  });

  it('stops at the most a course can have', async () => {
    const full = Array.from({ length: COURSE_PEOPLE_MAX }, (_, i) => `x${i}`);
    show(<Harness start={full} />);
    expect(
      await screen.findByText(`${COURSE_PEOPLE_MAX} chosen, the most a course can have`),
    ).toBeTruthy();
    const bo = screen.getByRole('checkbox', { name: /Bo Chen/ });
    expect(bo.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(bo);
    expect(screen.getByTestId('chosen').textContent).not.toContain('u_bo');
  });

  it('says so when there is nobody to choose', async () => {
    const onChange = vi.fn();
    renderInEditor(
      <CoursePeoplePicker chosen={[]} onChange={onChange} />,
      chromeValue('edit', { accountUserId: null, commentMentions: { candidates: [] } }),
    );
    expect(await screen.findByText(/Nobody to choose yet/)).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
