// A lookup table for names a file gives: a shape, a marker, an entity. Only the table's own rows answer, so a name every
// object inherits (`constructor`, `toString`) is an unknown name like any other.
export function ownNames<V>(rows: Record<string, V>): Record<string, V> {
  return Object.assign(Object.create(null) as Record<string, V>, rows);
}
