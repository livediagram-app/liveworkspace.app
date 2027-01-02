import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RenameFileDialog } from './RenameFileDialog';

const open = (name: string) => {
  const onRename = vi.fn();
  const onClose = vi.fn();
  render(<RenameFileDialog name={name} onRename={onRename} onClose={onClose} />);
  return { onRename, onClose, field: screen.getByLabelText<HTMLInputElement>('Name') };
};

describe('renaming a file from the viewer', () => {
  it('asks for the name alone and keeps the extension', () => {
    const { onRename, onClose, field } = open('Plan.pdf');
    expect(field.value).toBe('Plan');
    fireEvent.change(field, { target: { value: ' Ground Floor ' } });
    fireEvent.submit(field);
    expect(onRename).toHaveBeenCalledWith('Ground Floor.pdf');
    expect(onClose).toHaveBeenCalled();
  });

  it('takes no empty name, and a name with no extension as it is', () => {
    const { onRename, field } = open('LICENSE');
    fireEvent.change(field, { target: { value: '  ' } });
    fireEvent.submit(field);
    expect(onRename).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'NOTICE' } });
    fireEvent.submit(field);
    expect(onRename).toHaveBeenCalledWith('NOTICE');
  });

  it('links the article about files', () => {
    open('Plan.pdf');
    expect(document.querySelector('a[href*="/help/explorer/uploaded-files/"]')).toBeTruthy();
  });
});
