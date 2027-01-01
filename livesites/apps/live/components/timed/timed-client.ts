// The timed changes' calls (docs/specs/040-publishing/blueprints/timed-changes.md "Doors"): each answers the publish
// status as it then stands.
import type { PublishedCopy, PublishStatus } from '@livesites/api-schema/publish';
import { publishBase, publishCall, type PublishWho } from '@/components/publish/publish-client';

const post =
  (path: string, body: object = {}) =>
  (who: PublishWho, siteId: string) =>
    publishCall<PublishStatus>(who, `${publishBase(siteId)}/timed/${path}`, {
      method: 'POST',
      body,
    });
const id = encodeURIComponent;

export const takeDownNow = (rule: string) => post(`${id(rule)}/down`);
export const putUpNow = (rule: string) => post(`${id(rule)}/up`);
export const looksRight = (rule: string) => post(`${id(rule)}/right`);
export const answerAsk = (ask: string, say: 'live' | 'no') => post(`asks/${id(ask)}`, { say });

export const loadPublishedCopy = (who: PublishWho, siteId: string, signal?: AbortSignal) =>
  publishCall<PublishedCopy>(who, `${publishBase(siteId)}/timed/copy`, signal ? { signal } : {});
