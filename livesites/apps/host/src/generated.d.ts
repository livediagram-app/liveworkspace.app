// The example sites' modules (examples.ts): text, written by scripts/build-example-sites.ts before every build.
declare module '*.txt' {
  const text: string;
  export default text;
}
