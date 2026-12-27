// The pieces hidden with the wall they hang on (docs/specs/008-canvas/3d-view.md "Walls in front of you are cut away"):
// once a wall is half way down, what hangs on it is lifted out of the pieces' geometry, and everything drawn for it
// apart from that geometry (a Poster's picture, an idle Screen's logo, a Clock's moved hands, a Room Sign's lit lamp)
// follows this one list, so nothing of it is left hanging in the air.

const NONE: ReadonlySet<string> = new Set();

export class HungAway {
  private readonly back = new Map<string, () => void>();
  private readonly followers = new Set<(ids: ReadonlySet<string>) => void>();
  /** The pieces hidden now: a new set each time it changes. */
  ids: ReadonlySet<string> = NONE;

  /** Tells `fn` the hidden pieces now and each time they change; returns what stops it. */
  follow(fn: (ids: ReadonlySet<string>) => void): () => void {
    this.followers.add(fn);
    fn(this.ids);
    return () => this.followers.delete(fn);
  }

  /** Hides exactly `want`, each by `lift` (piece-lift.ts), putting back those no longer in it. */
  set(want: ReadonlySet<string>, lift: (id: string) => () => void): void {
    let changed = false;
    for (const [id, restore] of this.back)
      if (!want.has(id)) {
        restore();
        this.back.delete(id);
        changed = true;
      }
    for (const id of want)
      if (!this.back.has(id)) {
        this.back.set(id, lift(id));
        changed = true;
      }
    if (changed) this.tell();
  }

  /** The pieces' geometry was built afresh and shows every piece: nothing is hidden until the next `set`. */
  reset(): void {
    if (this.back.size === 0) return;
    this.back.clear();
    this.tell();
  }

  private tell(): void {
    this.ids = this.back.size > 0 ? new Set(this.back.keys()) : NONE;
    for (const fn of this.followers) fn(this.ids);
  }
}
