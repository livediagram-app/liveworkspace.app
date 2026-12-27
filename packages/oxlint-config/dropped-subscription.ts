// A subscription whose value is thrown away while rendering (each product's docs/specs/003-system-architecture/
// linting.md, `no-dropped-subscription`). It re-renders the component, and vitest shows it working, but the React
// Compiler keeps every read whose own inputs did not change, so in production the re-render shows the old value. The
// two shapes that say so for certain: a subscription hook called as a statement (`useStoreVersion();`), and `void
// version;`, written to name a dependency and deleted by the compiler. A read beside a subscription that is used for
// something else is the same fault, but telling one from a read of fixed state takes knowing what the callee reads, so
// react-state-and-effects.md carries that rule instead.
import {
  calleeName,
  nameOf,
  runsInRender,
  type AstNode,
} from '@liveworkspace/oxlint-config/store-get-in-render';

export const DROPPED_SUBSCRIPTION_MESSAGE =
  "This subscription's value is dropped, so the React Compiler keeps what is read beside it. Return the value from getSnapshot, pass it into the call, or readAt(value, read) from @liveworkspace/workbench/lib/read-at.";

// The hooks that do nothing but hand back a value that changes.
const VALUE_HOOKS = new Set([
  'useSyncExternalStore',
  'useStoreSlice',
  'useBrandIcons',
  'useIconCatalogs',
  'useCardOverflow',
  'useBriefsVersion',
  'useModelFootprintsOn',
  'useMediaQuery',
  'useIsMobileViewport',
  'useViewportWidth',
  'useNow',
  'useRelativeNow',
]);

/** True for a statement that drops a subscription's value while a component or hook renders. */
export function isDroppedSubscription(statement: AstNode): boolean {
  const said = statement.expression as AstNode;
  const dropped =
    said.type === 'CallExpression'
      ? VALUE_HOOKS.has(calleeName(said) ?? '')
      : // `void _rest` is how a field left out of a spread is marked, so a name that says it is unused is left alone.
        said.type === 'UnaryExpression' &&
        said.operator === 'void' &&
        /^[^_]/.test(nameOf(said.argument) ?? '_');
  return dropped && runsInRender(statement);
}
