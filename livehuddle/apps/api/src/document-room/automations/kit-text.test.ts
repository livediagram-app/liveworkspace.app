import { describe, expect, it } from 'vitest';
import { noticeNotesText } from './kit-text';
import type { TabDTO } from '../../types';

describe('noticeNotesText', () => {
  it('lists every Notice Board note, boards top to bottom, so Summarise with AI reads what the meeting wrote', () => {
    const tab = {
      elements: [
        {
          id: 'b2',
          type: 'shape',
          shape: 'notice-board',
          x: 0,
          y: 200,
          noticeNotes: [{ text: 'Ship the login' }],
        },
        { id: 'c', type: 'shape', shape: 'chair', x: 0, y: 0 },
        {
          id: 'b1',
          type: 'shape',
          shape: 'notice-board',
          x: 0,
          y: 10,
          noticeNotes: [{ title: 'Agenda', text: 'the rest' }, { title: 'Owner' }, null],
        },
      ],
    } as unknown as TabDTO;
    expect(noticeNotesText(tab)).toBe('- Agenda: the rest\n- Owner\n- Ship the login');
  });

  it('is empty when the tab has no notes', () => {
    expect(noticeNotesText({ elements: [] } as unknown as TabDTO)).toBe('');
  });
});
