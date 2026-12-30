import { afterEach, describe, expect, it, vi } from 'vitest';
import { changesetLog, engineLog } from './changeset-log';

afterEach(() => vi.restoreAllMocks());

describe('the changeset log lines', () => {
  it('go out at their level, one fingerprint each', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    changesetLog('info', '[changeset] applied', { ops: 2 });
    changesetLog('warn', '[changeset] refused', { status: 409 });
    expect(info).toHaveBeenCalledExactlyOnceWith('[changeset] applied', { ops: 2 });
    expect(warn).toHaveBeenCalledExactlyOnceWith('[changeset] refused', { status: 409 });
  });

  it("carry where the engine's own happened", () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    engineLog({ documentId: 'd1', tabId: 't1' })('[edit-ops] parsed', { ops: 1 });
    expect(info).toHaveBeenCalledExactlyOnceWith('[edit-ops] parsed', {
      documentId: 'd1',
      tabId: 't1',
      ops: 1,
    });
  });
});
