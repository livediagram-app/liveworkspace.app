// What the label tools and commands do (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents";
// blueprint docs/specs/030-knowledgebase/blueprints/page-labels.md "Interfaces and contracts"), shared by the MCP and
// the CLI so both answer alike: the labels listed, changed by name, and put on or taken off a page. The api holds
// the rules (a person's: names, the limits, who may); a label named here that the knowledgebase lacks is said in
// words before any request.
import type { ApiClient } from '@liveworkspace/api-client';
import { PART_WAY } from '@liveworkspace/agent-verbs/part-way';
import type {
  KnowledgeLabelChangeResponse,
  KnowledgeLabelsResponse,
  PageLabelsResponse,
} from '@liveknowledge/api-schema';
import { labelKey } from '@liveknowledge/document';
import type { LabelChangeInput } from '../mcp/label-schema';
import { apiRefusalOf } from '../api-refusal';
import { jsonBody, knowledgePath } from './paths';

type Api = Pick<ApiClient, 'json'>;
type Listed = KnowledgeLabelsResponse['labels'];

/** A label as an agent reads it: no id, which no tool takes. */
export type LabelRow = { name: string; colour: string; pages: number };

const rowOf = (l: Listed[number]): LabelRow => ({ name: l.name, colour: l.colour, pages: l.pages });

/** The knowledgebase's labels, most used first: one request. */
export async function listLabels(api: Api, documentId: string): Promise<Listed> {
  return (await api.json<KnowledgeLabelsResponse>(knowledgePath(documentId, 'labels'))).labels;
}

export const labelRowsOf = (labels: Listed): LabelRow[] => labels.map(rowOf);

/** Why a change was not made, in words, and the changes before it that were. */
export class LabelChangeStopped extends Error {
  readonly done: string[];
  constructor(message: string, done: string[]) {
    super(message);
    this.done = done;
  }
}

const unknownWords = (name: string, labels: Listed) =>
  labels.length
    ? `No label is called "${name}". Labels here: ${labels.map((l) => l.name).join(', ')}.`
    : 'This knowledgebase has no labels.';

/**
 * Each change in order, a label named by its name (ignoring case): one request a change after one read of the labels.
 * Answers what each did in words. A change the knowledgebase refuses (the api's words) or one naming a label it lacks
 * stops the rest with `LabelChangeStopped`, which says which were made.
 */
export async function changeLabels(
  api: Api,
  documentId: string,
  changes: readonly LabelChangeInput[],
): Promise<string[]> {
  let labels = await listLabels(api, documentId);
  const done: string[] = [];
  const idOf = (name: string) => {
    const key = labelKey(name.trim());
    const label = labels.find((l) => labelKey(l.name) === key);
    if (!label) throw new LabelChangeStopped(unknownWords(name, labels), done);
    return label;
  };
  const path = (...rest: string[]) => knowledgePath(documentId, 'labels', ...rest);
  for (const change of changes) {
    try {
      let answer: KnowledgeLabelChangeResponse;
      if ('make' in change) {
        answer = await api.json<KnowledgeLabelChangeResponse>(
          path(),
          jsonBody('POST', {
            name: change.make,
            ...(change.colour ? { colour: change.colour } : {}),
          }),
        );
        done.push(`Made "${answer.label?.name ?? change.make}" (${answer.label?.colour ?? ''}).`);
      } else if ('rename' in change) {
        const label = idOf(change.rename);
        answer = await api.json<KnowledgeLabelChangeResponse>(
          path(label.id),
          jsonBody('PUT', { name: change.to }),
        );
        done.push(`Renamed "${label.name}" to "${answer.label?.name ?? change.to}".`);
      } else if ('recolour' in change) {
        const label = idOf(change.recolour);
        answer = await api.json<KnowledgeLabelChangeResponse>(
          path(label.id),
          jsonBody('PUT', { colour: change.colour }),
        );
        done.push(`"${label.name}" is ${answer.label?.colour ?? change.colour} now.`);
      } else {
        const label = idOf(change.delete);
        answer = await api.json<KnowledgeLabelChangeResponse>(path(label.id), { method: 'DELETE' });
        done.push(
          `Deleted "${label.name}"${label.pages ? `, taken off ${label.pages} ${label.pages === 1 ? 'page' : 'pages'}` : ''}.`,
        );
      }
      // The counts stay as read: a rename, a recolour and a new label carry no page.
      const counts = new Map(labels.map((l) => [l.id, l.pages]));
      labels = answer.labels.map((l) => ({ ...l, pages: counts.get(l.id) ?? 0 }));
    } catch (error) {
      if (error instanceof LabelChangeStopped) throw error;
      // The api's refusal in its words; anything else (a 5xx, the network) is no fixable mistake, but says what was
      // done before it.
      const refused = apiRefusalOf(error);
      if (!refused && done.length === 0) throw error;
      throw new LabelChangeStopped((refused ?? PART_WAY).message, done);
    }
  }
  return done;
}

/** Labels put on a page and taken off, by name: one request. */
export function labelPage(
  api: Api,
  documentId: string,
  page: string,
  edit: { add?: readonly string[] | undefined; remove?: readonly string[] | undefined },
): Promise<PageLabelsResponse> {
  return api.json<PageLabelsResponse>(
    knowledgePath(documentId, 'pages', page, 'labels'),
    jsonBody('PUT', {
      ...(edit.add?.length ? { add: edit.add } : {}),
      ...(edit.remove?.length ? { remove: edit.remove } : {}),
    }),
  );
}
