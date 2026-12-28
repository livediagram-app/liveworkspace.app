// Settings that save as they change, whole each time (Publish Roadmap, Subscribe to Calendar): one save at a time, the
// newest waiting its turn, so two quick changes never cross on the way (the older landing last), and the first's answer
// or failure never puts back the second.

export type LatestSave<Kept> = {
  // The last of the run's saves was refused or didn't arrive.
  failed: boolean;
  // What the server holds now: the last answer it gave, or `before` when no save of the run landed.
  kept: Kept;
};

export type LatestSaves<Kept> = {
  /** Sends a change of `key`'s settings. Answers how the run ended to the change that began it, and null to one that
   *  joined a run already going (its change is saved by it). `before`: what the server held when the run began. */
  save: (key: string, before: Kept, send: () => Promise<Kept>) => Promise<LatestSave<Kept> | null>;
  /** Waits out a run, before something that must land after it (Unpublish, Turn Off). */
  settled: (key: string) => Promise<void>;
};

export function createLatestSaves<Kept>(): LatestSaves<Kept> {
  const runs = new Map<
    string,
    { join: (send: () => Promise<Kept>) => void; done: Promise<LatestSave<Kept>> }
  >();
  return {
    save: async (key, before, send) => {
      const going = runs.get(key);
      if (going) {
        going.join(send);
        return null;
      }
      let next: (() => Promise<Kept>) | null = send;
      const drain = async (): Promise<LatestSave<Kept>> => {
        const end: LatestSave<Kept> = { failed: false, kept: before };
        while (next) {
          const now = next;
          next = null;
          try {
            end.kept = await now();
            end.failed = false;
          } catch {
            end.failed = true;
          }
        }
        runs.delete(key);
        return end;
      };
      const done = drain();
      runs.set(key, { join: (later) => void (next = later), done });
      return done;
    },
    settled: async (key) => {
      await runs.get(key)?.done;
    },
  };
}
