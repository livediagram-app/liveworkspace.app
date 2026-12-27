// What a render works out from module state, kept fresh under the React Compiler (each product's docs/specs/
// 003-system-architecture/react-state-and-effects.md "The React Compiler"). A drawing reads the icon catalogues, a
// split pane reads a sheet store: neither takes what it reads as an argument, so the compiler keeps the first answer
// however often the component re-renders. `stamp` is the value the subscription returned (or an array of them), named
// here so the compiler works `read` out again when it moves. `void stamp` does not do that: the compiler deletes it.
export function readAt<T>(_stamp: unknown, read: () => T): T {
  return read();
}
