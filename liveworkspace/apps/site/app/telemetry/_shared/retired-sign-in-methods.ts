// The sign-ups and sign-ins by method no app sends any more, shared by every app's retired-events.ts (each product's
// docs/specs/017-telemetry/telemetry.md "Retired features"). For a short while in December 2026 each app's api sent one
// beside every sign-up and sign-in it counted, so a second app opened from an open session was counted as Already Signed
// In. The accounts Worker now counts each new account and each real sign-in once, under names of its own
// (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people sign in"), so the two counts never mix.

const RETIRED_ACTIONS: ReadonlySet<string> = new Set(['SignedUpWith', 'SignedInWith']);

/** Whether an event is a sign-up or a sign-in counted by method the old way, once per app. */
export function isRetiredSignInMethod(category: string, action: string): boolean {
  return category === 'Session' && RETIRED_ACTIONS.has(action);
}
