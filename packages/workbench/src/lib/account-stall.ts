/** How long a page whose hint says signed in waits for its session before it says it can't reach the account
 *  (AuthProvider's notice), and past which a first answer that did come counts as slow (first-session-ask.ts). The
 *  same 5 s a browser with no hint waits before it settles as a guest (useAccountBootstrap). */
export const ACCOUNT_STALL_MS = 5_000;
