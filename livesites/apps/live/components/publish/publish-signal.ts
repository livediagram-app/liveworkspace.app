// The room's word that the site's publish status changed (docs/specs/040-publishing/publishing.md "An open editor keeps
// up"), from the editor's room connection to the publish store and the list of rules. A module-level relay, as the
// linked charts' is: the connection and what listens sit far apart in the tree, and one editor runs per page.

/** `rules`: a rule tried to publish and its run is written, so what the site's rules say of themselves changed too. */
export type PublishSignal = { rules: boolean };

const listeners = new Set<(signal: PublishSignal) => void>();

export function emitPublishChanged(signal: PublishSignal): void {
  for (const onChange of [...listeners]) onChange(signal);
}

/** Calls `onChange` with each from now on; answers the unsubscribe. */
export function onPublishChanged(onChange: (signal: PublishSignal) => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}
