// A text file a person picked or dropped (a CSV above all), read in the encoding it was saved in. A CSV saved by a
// spreadsheet on Windows is often Windows-1252 rather than UTF-8 (and its "Unicode Text" is UTF-16): read as UTF-8,
// as `file.text()` reads everything, each accent and currency sign in it became a replacement character.
export async function readTextFile(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Not UTF-8: every byte is a character in Windows-1252, so nothing is lost.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
