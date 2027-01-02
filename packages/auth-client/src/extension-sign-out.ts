// Signing out tells the browser extension (liveworkspace/docs/specs/024-extension/extension.md "Talking to the sites"), so
// it clears what it keeps for the person at once. One helper for every sign-out: askSignOut runs it for every app's
// page, liveworkspace.app's own sign-out for itself.

/** Tells it, waiting a second at most for its answer, as the page is usually about to leave. Never rejects. The message
 *  is fetched only now, since account menus are in every page's first load; not fetched, the sign-out stands and the
 *  extension clears at its next check. */
export async function tellExtension(): Promise<void> {
  try {
    const { tellExtensionSignedOut } = await import('@liveworkspace/sites/extension');
    await tellExtensionSignedOut();
  } catch {
    // Not fetched.
  }
}
