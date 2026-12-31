// The little of `node:path`'s posix this package needs, so the api's Worker runs it too.

/** A path's folder: `.` for a bare name, `/` for one at the root. */
export function dirname(path: string): string {
  const at = path.lastIndexOf('/');
  if (at < 0) return '.';
  return at === 0 ? '/' : path.slice(0, at);
}

/** A relative path with its empty and `.` segments gone; `.` when none is left. `..` is the caller's to refuse. */
export function tidyPath(path: string): string {
  return (
    path
      .split('/')
      .filter((segment) => segment !== '' && segment !== '.')
      .join('/') || '.'
  );
}
