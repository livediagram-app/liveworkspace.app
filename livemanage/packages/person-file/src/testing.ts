// Tests only: who asks, and a catchup with one of everything in it.
import type { Level } from '@livemanage/people';
import type { Caller } from './caller';

export { requestSuite } from './request-suite';
export const OWNER = 'user_owner';
export const PAT = 'user_pat';

export const caller = (level: Level | null, id = OWNER, agent: string | null = null): Caller => ({
  id,
  name: id === OWNER ? 'Olive Owner' : 'Pat Participant',
  agent,
  level,
});

export const CATCHUP = {
  kind: 'catchup',
  date: '2026-12-03',
  sentiment: 'tough',
  headline: 'A long month',
  parts: [
    { id: 'n1', heading: 'Private', text: 'Thinking of leaving', shared: false },
    { id: 'n2', heading: 'Next steps', text: 'Pair on the launch', shared: true },
  ],
  themes: ['Workload'],
  actions: [
    { id: 'a1', text: 'Move the launch', due: '2026-12-10', assignee: PAT },
    { id: 'a2', text: 'Book leave', assignee: null },
  ],
} as const;
