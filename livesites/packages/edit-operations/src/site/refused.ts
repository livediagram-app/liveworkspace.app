// A site change refused (docs/specs/024-agents/site-for-agents.md "change_site"): its code and the words the agent
// reads. Thrown inside the engine and answered as the batch's refusal, naming the change.
import type { SiteRefusalCode } from '@livesites/api-schema';

export class SiteRefused extends Error {
  readonly code: SiteRefusalCode;
  constructor(code: SiteRefusalCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'SiteRefused';
  }
}
