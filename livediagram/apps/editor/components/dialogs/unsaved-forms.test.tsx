// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShapeElement } from '@livediagram/document';
import { CodeEditDialog } from '@liveworkspace/workbench/components/dialogs/CodeEditDialog';
import { CollabComposer } from '@/components/canvas/collab/CollabComposer';
import { QuizEditDialog } from '@/components/canvas/collab/quiz/QuizEditDialog';
import { AltTextForm } from '@/components/diagram-check/AltTextForm';
import { settleWork } from '@/lib/settle-work';
import { AssignActionDialog } from './AssignActionDialog';
import { LinkPickerDialog } from './LinkPickerDialog';
import { LiveStatusDialog } from './LiveStatusDialog';
import { MindOutlineDialog } from './MindOutlineDialog';
import { TextImportPanel } from './TextImportPanel';

// A dialog nobody has pressed Save in, when the diagram locks (docs/specs/027-repositories/github-diagrams.md "Unsaved
// when it locks"): what it holds goes into the diagram, or its words come back to be copied. Untouched, neither.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/document/d1' }));

afterEach(cleanup);

const save = vi.fn();
const noop = () => {};
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const box = (i = 0) => screen.getAllByRole('textbox')[i]!;
const quiz = { id: 'q', type: 'shape', shape: 'quiz', label: 'Q' } as unknown as ShapeElement;
const link = (
  <LinkPickerDialog
    title="Link element"
    currentLink={null}
    tabs={[]}
    currentTabId="t1"
    initialMode="url"
    recentDocuments={[]}
    onCommit={save}
    onClose={noop}
  />
);
const status = (
  <LiveStatusDialog
    url={undefined}
    status={undefined}
    now={0}
    onSave={save}
    onRemove={noop}
    onClose={noop}
  />
);
const quizDialog = <QuizEditDialog element={quiz} open onClose={noop} onSave={save} />;
const outline = (
  <MindOutlineDialog
    initialText={'Root\n- A'}
    summarise={() => ({ added: 0, renamed: 1, restyled: 0, moved: 0, removed: [] })}
    onSave={save}
    onClose={noop}
  />
);
const write = (row: HTMLElement, words: string) => {
  row.textContent = words;
  fireEvent.input(row);
};

type Case = [name: string, form: ReactElement, edit: () => void];
const SAVED: Case[] = [
  [
    'code',
    <CodeEditDialog key="c" code="a" language="ts" onCommit={save} onClose={noop} />,
    () => type(screen.getByRole('textbox', { name: 'Code' }), 'late'),
  ],
  [
    'a description',
    <AltTextForm
      key="a"
      target="tab"
      initial=""
      onSave={save}
      onCancel={noop}
      writeWithAi={null}
    />,
    () => type(box(), 'late'),
  ],
  ['a link', link, () => type(box(), 'https://late.example.com')],
  ['a status address', status, () => type(box(), 'https://late.example.com/status.json')],
  [
    'a quiz',
    quizDialog,
    () => {
      type(box(1), 'late');
      type(box(2), 'later');
    },
  ],
  ['an outline', outline, () => write(screen.getByRole('textbox', { name: 'Root' }), 'late')],
];
const COPIED: Case[] = [
  ['a link that is no address', link, () => type(box(), 'late words')],
  ['a status address refused', status, () => type(box(), 'http://late')],
  ['a quiz with no answers', quizDialog, () => type(box(), 'late?')],
  [
    'an outline with no root',
    outline,
    () => write(screen.getByRole('textbox', { name: 'Root' }), ''),
  ],
  [
    'text to import',
    <TextImportPanel
      key="t"
      formatTitle="Mermaid"
      placeholder=""
      onImportText={save}
      onImportFile={save}
      onDone={noop}
    />,
    () => type(box(), 'late'),
  ],
  [
    'an action',
    <AssignActionDialog
      key="x"
      open
      existing={null}
      elementLabel="Box"
      teams={[]}
      ownerId={null}
      selfUserId="me"
      selfName="Ada"
      documentTeamId={null}
      emailEnabled={false}
      onSubmit={save}
      onClose={noop}
    />,
    () => type(screen.getByDisplayValue('Box'), 'late'),
  ],
  [
    'an idea',
    <CollabComposer
      key="i"
      textColor="#000"
      placeholder="Add"
      ariaLabel="Add"
      sendLabel="Send"
      maxLength={100}
      onSubmit={save}
    />,
    () => type(box(), 'late'),
  ],
];

describe('a form when the diagram locks', () => {
  it.each([...SAVED, ...COPIED])('%s left as it opened does nothing', (_name, form) => {
    save.mockClear();
    render(form);
    expect(settleWork()).toEqual([]);
    expect(save).not.toHaveBeenCalled();
  });

  it.each(SAVED)('%s goes into the diagram', (_name, form, edit) => {
    save.mockClear();
    render(form);
    edit();
    expect(settleWork()).toEqual([]);
    expect(save).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(save.mock.calls[0])).toContain('late');
  });

  it.each(COPIED)('%s comes back as words', (_name, form, edit) => {
    save.mockClear();
    render(form);
    edit();
    expect(settleWork()).toHaveLength(1);
    expect(save).not.toHaveBeenCalled();
  });

  it('a comment being written is left alone: a locked diagram still takes it', () => {
    render(
      <CollabComposer
        textColor="#000"
        placeholder="Add"
        ariaLabel="Add"
        sendLabel="Send"
        maxLength={100}
        fieldKey="t1:e1"
        onSubmit={save}
      />,
    );
    type(box(), 'late');
    expect(settleWork()).toEqual([]);
  });
});
