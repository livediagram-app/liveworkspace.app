// Where an undo step made of many changes ends early. A burst (useBurstCheckpoint) takes one checkpoint and lets the
// changes that follow within its window join it; once the person undoes or redoes, that checkpoint is no longer the
// newest step, and a change joining it would have no step of its own: the next undo would take back something older
// with it. So every editor's undo, redo and history reset call `endUndoBursts`, and a burst goes on only in the epoch
// it opened in. One count for the page: a burst closed early by another history costs one extra step, nothing more.

let epoch = 0;

export function endUndoBursts(): void {
  epoch += 1;
}

export function undoBurstEpoch(): number {
  return epoch;
}
