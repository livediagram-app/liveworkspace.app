import { expect, it } from 'vitest';
import { collaboratorRowDetail } from './collaborator-roster';

// The roster itself is tested in packages/workbench; this editor's word is a page, not a tab.
it('says an agent is at work on the page', () => {
  const agent = {
    id: 'a1',
    name: 'Webber',
    color: '#3b82f6',
    status: 'online',
    agent: true,
  } as const;
  expect(collaboratorRowDetail(agent, false, 0)).toBe('Working on this page');
  expect(collaboratorRowDetail({ ...agent, statusLine: 'adding payment' }, false, 0)).toBe(
    'adding payment',
  );
});
