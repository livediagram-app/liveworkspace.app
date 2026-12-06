// Placeholder: replaced by the Ask module (extension.md "Side panel").
import type { Api } from './api';

export const ASK_PORT = 'ask';
export const ASK_PENDING_KEY = 'pendingAsk';

/** What Ask is told about the page the person is on: its title and link, and the text they picked or the page's. */
export type AskContext = { title: string; url: string; text: string; selection: boolean };
export type PendingAsk = { question?: string; context?: AskContext; at: number };

export function serveAsk(_api: Api, _port: chrome.runtime.Port) {}
