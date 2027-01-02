// What a browser and the API agree on beyond the bodies.
import { createSignedInHintReader } from '@liveworkspace/api-schema/signed-in-hint';

export const SIGNED_IN_HINT_COOKIE = 'lpeople_signed_in';
/** Whether the browser says it is signed in, or null where it says nothing. */
export const signedInHintOf = /* @__PURE__ */ createSignedInHintReader(SIGNED_IN_HINT_COOKIE);

/** Raised when a stored person changes shape, so an open tab knows to reload. */
export const PERSON_FORMAT = 1;
export const PERSON_FORMAT_HEADER = 'X-Livemanage-Format';
export const BUILD_ID_HEADER = 'X-Livemanage-Build';

/** What a file in the Trash answers, only to someone who could have opened it. */
export const PERSON_TRASHED_ERROR = 'person_trashed';

/** The door a script or an assistant came in by (`mcp` or `cli`), and the assistant's own name: what a record it adds
 *  is marked with. */
export const CLIENT_HEADER = 'X-Livemanage-Client';
export const AGENT_HEADER = 'X-Livemanage-Agent';

/** `GET /api/capabilities`: what this deployment can do. */
export type CapabilitiesResponse = {
  apiBase?: string;
  authEnabled?: boolean;
  emailEnabled: boolean;
  personFormat?: number;
};
