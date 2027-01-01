import {
  AGENT_HEADER,
  BUILD_ID_HEADER,
  CLIENT_HEADER,
  PERSON_FORMAT_HEADER,
  PERSON_TRASHED_ERROR,
} from '@livemanage/api-schema';
import { corsHeaders, createResponses } from '@liveworkspace/api-kit/responses';
import type { PutAwayAnswers } from '@liveworkspace/index-app';

export const CORS_HEADERS = corsHeaders({
  allowHeaders: [CLIENT_HEADER, AGENT_HEADER],
  exposeHeaders: [PERSON_FORMAT_HEADER, BUILD_ID_HEADER],
});
export const {
  json,
  noContent,
  notFound,
  badRequest,
  forbidden,
  methodNotAllowed,
  payloadTooLarge,
  rateLimited,
  signInRequired,
  conflict,
  missingAuth,
} = createResponses(CORS_HEADERS);

export const PUT_AWAY_ANSWERS: PutAwayAnswers = {
  archived: () => conflict('archived'),
  trashed: () => json({ error: PERSON_TRASHED_ERROR }, { status: 410 }),
};
