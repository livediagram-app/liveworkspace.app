import type { ItemAiDoor } from '@liveworkspace/ask/server';
import type { ItemHost } from '@liveworkspace/automations/room';
import type { SubscriptionFetcher } from '@liveworkspace/subscription';
import type { PersonRoom } from './person/room';

type Limiter = { limit: (input: { key: string }) => Promise<{ success: boolean }> };

export type Env = {
  PERSON_ROOM: DurableObjectNamespace<PersonRoom>;
  INDEX_ORIGIN?: string;
  INDEX?: Fetcher;
  INDEX_KEY?: string;
  ACCOUNTS?: Fetcher;
  ACCOUNTS_URL?: string;
  API_RESOURCE?: string;
  ACCOUNTS_CLIENT_ID?: string;
  ACCOUNTS_CLIENT_SECRET?: string;
  AUTH_ORIGIN?: string;
  OAUTH_ISSUER?: string;
  CLI_MIN_VERSION?: string;
  BUILD_ID?: string;
  MEDIA_KEY?: string;
  MEDIA_URL?: string;
  MEDIA?: Fetcher;
  DRIVE_KEY?: string;
  DATA_EXPORT_KEY?: string;
  COMMUNITY_KEY?: string;
  PRO_ENABLED?: string;
  SUBSCRIPTION_KEY?: string;
  SUBSCRIPTION_URL?: string;
  SUBSCRIPTION?: SubscriptionFetcher;
  WRITE_RATE_LIMITER?: Limiter;
  API_TOKEN_READ_RATE_LIMITER?: Limiter;
  SHARE_RATE_LIMITER?: Limiter;
  EVENTS_RATE_LIMITER?: Limiter;
  TELEMETRY_ENABLED?: string;
  TELEMETRY_URL?: string;
  TELEMETRY?: Fetcher;
  TELEMETRY_KEY?: string;
  /** Workers AI, for the drafts someone asks for. Absent, only a space's own key answers. */
  AI?: NonNullable<ItemAiDoor['builtIn']>;
  EMAIL?: SendEmail;
  EMAIL_FROM?: string;
  APP_BASE_URL?: string;
};
/** The same, inside a person's object: with its own database and rules. */
export type RoomEnv = Env & ItemHost & { DB: D1Database };
