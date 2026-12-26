// docs/specs/012-collaboration/proximity-audio.md "The wire": a presence id is per connection, so a speaker who
// reconnects is heard and seen under their new id, on the subscription already running.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioGraph } from './audio-graph';
import { CallReceiver } from './call-receiver';
import {
  callMaximised,
  callMedia,
  pruneCallPeers,
  receiveCallOp,
  resetCallMedia,
  resetCallPeers,
  setCallLevels,
  setCallMaximised,
} from './calls-store';

const locator = (trackName: string) => ({ sessionId: 's1', trackName, token: 'a' });
const track = { kind: 'call-track', tabId: 't', track: locator('mic'), video: locator('cam') };
const stream = {} as MediaStream;

function make() {
  const graph = { attach: vi.fn(), detach: vi.fn(), place: vi.fn(), rename: vi.fn() };
  return { graph, receiver: new CallReceiver(graph as unknown as AudioGraph) };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  resetCallPeers();
  resetCallMedia();
  vi.useRealTimers();
});

describe('CallReceiver when a speaker reconnects', () => {
  it('moves their voice and camera to the new connection while the old one lingers', () => {
    const { graph, receiver } = make();
    setCallLevels([{ id: 'old', key: 'bob' }]);
    receiveCallOp('old', track);
    receiver.onTrack('s1', 'mic', stream);
    receiver.onTrack('s1', 'cam', stream);
    setCallMaximised({ id: 'old', media: 'video' });
    setCallLevels([
      { id: 'old', key: 'bob' },
      { id: 'new', key: 'bob' },
    ]);
    receiveCallOp('new', track);
    receiver.follow();
    expect(graph.rename).toHaveBeenCalledWith('old', 'new');
    expect([...callMedia().keys()]).toEqual(['new']);
    expect(callMaximised()).toEqual({ id: 'new', media: 'video' });
    receiver.onTrackEnded('s1', 'mic');
    expect(graph.detach).toHaveBeenCalledWith('new');
  });

  it('attaches to the newer of two connections of one person', () => {
    const { graph, receiver } = make();
    setCallLevels([
      { id: 'old', key: 'bob' },
      { id: 'new', key: 'bob' },
    ]);
    receiveCallOp('old', track);
    receiveCallOp('new', track);
    receiver.onTrack('s1', 'mic', stream);
    expect(graph.attach).toHaveBeenCalledWith('new', stream);
    receiver.follow();
    expect(graph.rename).not.toHaveBeenCalled();
  });

  it('gives a voice to nobody else while its owner is here, and follows it once they are gone', () => {
    const { graph, receiver } = make();
    setCallLevels([
      { id: 'bob', key: 'bob' },
      { id: 'mal', key: 'mal' },
    ]);
    receiveCallOp('bob', track);
    receiver.onTrack('s1', 'mic', stream);
    receiveCallOp('mal', track);
    receiver.follow();
    expect(graph.rename).not.toHaveBeenCalled();
    pruneCallPeers(new Set(['mal']));
    receiver.follow();
    expect(graph.rename).toHaveBeenCalledWith('bob', 'mal');
  });
});
