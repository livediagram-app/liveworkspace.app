// What a proximity call does with what it receives (docs/specs/012-collaboration/proximity-audio.md "Hearing";
// video-and-screen-bubbles.md "The bubble"): a microphone into the audio graph, placed by distance and side, and a
// camera or screen into its owner's bubble. The SFU names a track by its publishing session; the peers' locators say
// whose it is.
import type { AudioGraph } from './audio-graph';
import { MEDIA_OF, type CallScene } from './call-config';
import { followedTo, presenceOf } from './call-subscriptions';
import {
  callKeys,
  callMaximised,
  callMedia,
  callPeers,
  setCallMaximised,
  setCallMedia,
} from './calls-store';
import { placeFor, togetherWith } from './hearing';
import type { CallZoning } from './zones';

export class CallReceiver {
  private readonly graph: AudioGraph;
  // Publisher session and track → the presence id it was received for, so an ended track finds its owner even after
  // the owner's locator has gone.
  private readonly owners = new Map<string, string>();

  constructor(graph: AudioGraph) {
    this.graph = graph;
  }

  /** Place every speaker heard: by distance in your room or the open, full volume from a stage, by side. */
  place(heard: ReadonlySet<string>, scene: CallScene, zoning: CallZoning): void {
    const self = scene.self;
    if (!self) return;
    for (const id of heard) {
      const at = scene.walkers.get(id);
      if (!at) continue;
      const { gain, pan } = placeFor(self, at, togetherWith(id, zoning));
      this.graph.place(id, gain, pan);
    }
  }

  /** A track arrived; a microphone was attached when it answers true, so the caller places it. */
  onTrack(publisherSessionId: string, trackName: string, stream: MediaStream): boolean {
    const named = presenceOf(callPeers(), publisherSessionId, trackName);
    if (!named) return false;
    // Two connections of one person, the old one not yet found dead: the newer is where they stand.
    const id = followedTo(callPeers(), callKeys(), publisherSessionId, trackName, named) ?? named;
    this.owners.set(`${publisherSessionId}|${trackName}`, id);
    const media = MEDIA_OF[trackName];
    if (media) {
      setCallMedia(id, media, stream);
      return false;
    }
    this.graph.attach(id, stream);
    return true;
  }

  /**
   * A peer's locators changed: a track whose owner reconnected follows them to their new presence id (a presence id is
   * per connection; proximity-audio.md "The wire"), so their voice still fades as they walk and their bubble still
   * shows. The old id may linger beside the new one until the room finds its socket dead, so the same person (their
   * roster key) moves at once; anyone else only once the old id no longer names the track.
   */
  follow(): void {
    const peers = callPeers();
    const keys = callKeys();
    for (const [track, from] of this.owners) {
      const [sessionId, trackName] = track.split('|') as [string, string];
      const to = followedTo(peers, keys, sessionId, trackName, from);
      if (!to) continue;
      this.owners.set(track, to);
      const media = MEDIA_OF[trackName];
      if (!media) {
        this.graph.rename(from, to);
        continue;
      }
      const stream = callMedia().get(from)?.[media] ?? null;
      const large = callMaximised();
      setCallMedia(to, media, stream);
      if (large?.id === from && large.media === media) setCallMaximised({ id: to, media });
      setCallMedia(from, media, null);
    }
  }

  onTrackEnded(publisherSessionId: string, trackName: string): void {
    const key = `${publisherSessionId}|${trackName}`;
    const id = this.owners.get(key) ?? presenceOf(callPeers(), publisherSessionId, trackName);
    this.owners.delete(key);
    if (!id) return;
    const media = MEDIA_OF[trackName];
    if (media) setCallMedia(id, media, null);
    else this.graph.detach(id);
  }

  clear(): void {
    this.owners.clear();
  }
}
