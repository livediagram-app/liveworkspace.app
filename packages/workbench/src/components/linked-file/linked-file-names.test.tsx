// @vitest-environment jsdom
// The name an element showing a file is read out by (linked-files.md "What the element keeps").
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { tellLinkedFileName, useNamedByFile } from './linked-file-names';

const picture = {
  id: 'el',
  type: 'image',
  linkedFile: { id: 'f1', name: 'Contract.pdf', group: 'pdf' },
};
afterEach(() => act(() => tellLinkedFileName('f1', null)));

describe('the name of an element showing a file', () => {
  it('is the stored one until the file is read, then the one of now', () => {
    const { result } = renderHook(() => useNamedByFile(picture));
    expect(result.current).toBe(picture);
    act(() => tellLinkedFileName('f1', 'Signed Contract.pdf'));
    expect(result.current.linkedFile).toEqual({
      ...picture.linkedFile,
      name: 'Signed Contract.pdf',
    });
    expect(picture.linkedFile.name).toBe('Contract.pdf');
  });

  it('is the stored one again once the file is not theirs to read', () => {
    tellLinkedFileName('f1', 'Signed Contract.pdf');
    const { result } = renderHook(() => useNamedByFile(picture));
    act(() => tellLinkedFileName('f1', null));
    expect(result.current).toBe(picture);
  });

  it('leaves an element with no file, and one whose file kept its name, as they are', () => {
    const square = { id: 'sq', type: 'square' };
    expect(renderHook(() => useNamedByFile(square)).result.current).toBe(square);
    tellLinkedFileName('f1', 'Contract.pdf');
    expect(renderHook(() => useNamedByFile(picture)).result.current).toBe(picture);
  });

  it('draws nothing again for another element, or for the same name twice', () => {
    let square = 0;
    let file = 0;
    renderHook(() => (square++, useNamedByFile({ id: 'sq', type: 'square' })));
    renderHook(() => (file++, useNamedByFile(picture)));
    act(() => tellLinkedFileName('f1', 'New.pdf'));
    act(() => tellLinkedFileName('f1', 'New.pdf'));
    act(() => tellLinkedFileName('other', 'Else.pdf'));
    expect([square, file]).toEqual([1, 2]);
  });
});
