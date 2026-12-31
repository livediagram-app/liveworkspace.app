// What every editor's embed-put-away test shares (liveworkspace/docs/specs/004-index/one-explorer.md "Put away while
// open in an embed"): a stand-in for a slice of the editor's state, and next/dynamic loading its module for real.
import { lazy, Suspense, type ComponentType } from 'react';

/** A slice holding `held`; anything else asked of it is a callable that does nothing, with a ref's empty `current` and
 *  the same for whatever is asked of it in turn. */
export function stubSlice<Slice>(held: Record<string, unknown> = {}): Slice {
  const made: Record<PropertyKey, unknown> = { ...held };
  return new Proxy(() => undefined, {
    get(_, key) {
      if (typeof key === 'symbol' || key === 'then') return undefined;
      if (!(key in made)) made[key] = key === 'current' ? null : stubSlice();
      return made[key];
    },
  }) as Slice;
}

type Loaded = ComponentType<object> | { default: ComponentType<object> };

/** next/dynamic's stand-in, loading the module the page asks for, so the card under test is the one readers see. */
export function lazyDynamic(load: () => Promise<Loaded>) {
  const Lazy = lazy(async () => {
    const loaded = await load();
    return { default: 'default' in loaded ? loaded.default : loaded };
  });
  return function Dynamic(props: object) {
    return (
      <Suspense>
        <Lazy {...props} />
      </Suspense>
    );
  };
}
