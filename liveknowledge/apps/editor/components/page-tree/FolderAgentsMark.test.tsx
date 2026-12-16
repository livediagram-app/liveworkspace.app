// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Participant } from '@/lib/identity';
import { FolderAgentsMark } from './FolderAgentsMark';

// docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The page tree" (Work Tracker 1883): the agents beneath a
// closed page, on its row.
afterEach(cleanup);

const agent = (id: string, name: string, color: string): Participant => ({
  id,
  name,
  color,
  role: 'edit',
  status: 'online',
  agent: true,
});
const PRIYA = agent('a1', "Priya Shah's Agent", '#ec4899');
const SAM = agent('a2', "Sam Lee's Agent", '#0ea5e9');

describe('FolderAgentsMark', () => {
  it('shows one agent as its face in its owner’s colour, named with where it works', () => {
    const label = "Working beneath: Priya Shah's Agent on Rollbacks";
    render(<FolderAgentsMark beneath={{ agents: [PRIYA], label }} />);
    const mark = screen.getByRole('img', { name: label });
    expect(mark.dataset.folderAgents).toBe('1');
    expect(mark.textContent).not.toContain('+');
    const face = mark.querySelector<HTMLElement>('[role="img"]')!;
    expect(face.style.getPropertyValue('--identity')).toBe('#ec4899');
  });

  it('shows several agents once: the first face and a count of the rest', () => {
    const label = "Working beneath: Priya Shah's Agent on Rollbacks; Sam Lee's Agent on Expenses";
    render(<FolderAgentsMark beneath={{ agents: [PRIYA, SAM], label }} />);
    const mark = screen.getByRole('img', { name: label });
    expect(mark.dataset.folderAgents).toBe('2');
    expect(mark.textContent).toBe('+1');
  });

  it('draws nothing with no agent', () => {
    const { container } = render(<FolderAgentsMark beneath={{ agents: [], label: '' }} />);
    expect(container.innerHTML).toBe('');
  });
});
