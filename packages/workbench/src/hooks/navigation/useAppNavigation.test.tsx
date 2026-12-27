// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureWorkbench, resetWorkbenchForTests } from '../../bindings';
import { onLeaveSave } from '../../lib/page-leave';
import { testBindings } from '../../lib/testing/bindings';

const said: string[] = [];
const router = { push: () => void said.push('push'), replace: () => void said.push('replace') };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const { useAppNavigation } = await import('./useAppNavigation');

afterEach(() => {
  said.length = 0;
  resetWorkbenchForTests();
});

// docs/specs/006-document/per-tab-storage.md "Saving": what a field still waits to save goes when the editor is left.
describe('the app’s own navigation', () => {
  it('saves what a field still holds before the router moves', () => {
    configureWorkbench(testBindings());
    const off = onLeaveSave(() => void said.push('saved'));
    const { result } = renderHook(() => useAppNavigation());
    result.current.push('/document/b');
    result.current.replace('/document/c');
    off();
    expect(said).toEqual(['saved', 'push', 'saved', 'replace']);
  });
});
