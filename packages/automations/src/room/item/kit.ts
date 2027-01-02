// What an app's room hands the item engine (liveworkspace/docs/specs/018-automations/automations.md "Built once";
// blueprint item-engine.md "The kit"): its kinds, how to read the item, and how to do what the shared steps and its
// own steps do. Everything a run touches outside the item's own Automations tables goes through here.
import type { SenderAllowance } from '@liveworkspace/index-app';
import type { App, CrossAppChain } from '@liveworkspace/index-client';
import type { ItemTier } from '@liveworkspace/subscription';
import type { TelemetryWireEvent } from '@liveworkspace/telemetry';
import type {
  ItemEvent,
  ItemFillContext,
  ItemKinds,
  ItemNames,
  ItemOutline,
  ItemPart,
  ItemRule,
  ItemWord,
} from '../../item';
import type { AutomationGone, AutomationPerson } from '../../types';
import type { AutomationsAi } from '../automation-ai';
import type { AutomationSendsClient } from '../automation-sends';
import type { AutomationStore } from '../automation-store';
import type { CrossAppClient } from '../cross-app';
import type { Sql } from '../sql';
import type { RunWatch } from './watch';

// How a step went, as its line on the Audit Trail says it. `gone`: what a failure names that the item lacks.
// `skip`: nothing was wrong and nothing was done (a limit, nothing to do): the run goes on and ends Skipped with it.
// `pause`: the rule's author lost the right the step acts with, so the rule stops now, to be taken over.
export type StepOutcome =
  // `reached`, `limit`, `unsure`: for a run its item watches (watch.ts).
  | { ok: true; text: string; reached?: readonly string[]; limit?: { until: number } }
  | {
      ok: false;
      text: string;
      gone?: AutomationGone;
      skip?: true;
      pause?: true;
      limit?: { until: number };
      unsure?: true;
    };

// What an app says of a run before it spends anything (spec "Runs, limits and loops"): `skip`, it would do nothing, so
// it ends Skipped with these words, free; `later`, the app has put it off itself, so it leaves no trace; `paid`, the
// app has spent the month's runs for it already (both ends of a change taken when it goes up), so it spends none;
// `pause`, the rule's author lost the right it acts with, so the rule stops now, to be taken over, free.
export type RunBefore = { skip: string } | { later: true } | { paid: true } | { pause: string };

// The steps in other apps (cross-app.ts): how the room reaches the index, and which app the item is.
export interface ItemCrossApp {
  client: CrossAppClient | null;
  app: App;
}

// What a run's message is about, as the index takes it: a tab's title and link.
export type ItemSendSubject = { title: string; url: string };

// One email a rule sends.
// `replyTo`: the visitor's address. `direct`: a visitor's words, for the one person they are meant for, so it goes
// whatever that person chose for notification emails.
export type ItemMessage = {
  subject: string;
  body: string;
  rule: string;
  replyTo?: string;
  direct?: true;
};

// A typed-in address's unsubscribe links: the one-click door, and the page the email's link opens.
export type ItemOptOutLinks = { unsubscribeUrl: string; unsubscribePage: string };

// The app's email sender, over its own templates and client.
export interface ItemMailer {
  // The item's owner's day of emails to typed-in addresses, over every item in every app (automation-addresses.ts).
  allowance: SenderAllowance;
  optOutDoor: (token: string) => string;
  optOutPage: (token: string) => string;
  // A typed-in address, with its own unsubscribe links.
  sendToAddress: (
    address: string,
    message: ItemMessage,
    links: ItemOptOutLinks,
  ) => Promise<unknown>;
  // An account person, by id (they manage their own notifications): false when there is no address to send to,
  // 'unsent' when there is one and the email could not be sent, 'unsure' when it may have been.
  sendToPerson: (personId: string, message: ItemMessage) => Promise<boolean | 'unsent' | 'unsure'>;
}

// What a rule's own change is tagged with, so the events it queues obey the chain rules.
export type ItemSource = {
  role: 'automation';
  rule: string;
  chain: number;
  // The chain across apps the run goes on in, for what its writes queue.
  cross?: CrossAppChain;
};

// What an app's own step is run with.
export interface ItemActionContext {
  rule: ItemRule;
  event: ItemEvent;
  outline: ItemOutline;
  names: ItemNames;
  // The run's tab, when it has one.
  tab: { id: string; name: string; url: string } | null;
  // A text with the run's values filled in.
  fill(text: string): string;
  source: ItemSource;
  // The chain across apps the run goes on in: its event's, or one it starts. This rule is not in it yet.
  cross: CrossAppChain;
  now: number;
}

export type ItemActionRunner = (action: ItemPart, ctx: ItemActionContext) => Promise<StepOutcome>;

export type SnapshotDone = { ok: true } | { ok: false; reason: string };

export interface ItemRoomKit {
  kinds: ItemKinds;
  itemId: string;
  itemWord: ItemWord;
  // The telemetry category the item's runs are counted under ('Document', 'Design', 'Space').
  category: string;
  outline(): Promise<ItemOutline>;
  tabUrl(tabId: string): string;
  snapshots: {
    list(): Promise<{ id: string; name: string | null }[]>;
    take(name: string, author: AutomationPerson): Promise<SnapshotDone>;
    // `reason` 'snapshot_missing' when the snapshot is gone.
    revert(id: string, author: AutomationPerson): Promise<SnapshotDone>;
  };
  // The item's text (or one tab's) for Summarise with AI.
  text(tabId?: string): Promise<string>;
  // Add a Tab from a Template; absent where the app has none.
  addTab?(
    template: string,
    name: string,
  ): Promise<{ id: string; name: string } | { failed: string }>;
  mail: ItemMailer | null;
  sends: AutomationSendsClient<ItemSendSubject> | null;
  // Steps in other apps; absent, they fail with "Steps in other apps aren't set up here".
  crossApp?: ItemCrossApp;
  ai: { client: AutomationsAi | null; gateway?: string };
  // The app's own steps, by kind.
  run: Readonly<Record<string, ItemActionRunner>>;
  // The app's own values that need the room (the rest are filled by their kinds from the event). `rule` says which
  // values and conditions are named, so only those are worked out.
  values?(event: ItemEvent, rule: ItemRule): Promise<Readonly<Record<string, string>>>;
  // Asked once a run's conditions hold, before one of the month's runs is spent. Null: the run goes on.
  before?(rule: ItemRule, event: ItemEvent): Promise<RunBefore | null>;
  // The app's own record of what a run reached (watch.ts), for a trigger it keeps one for. Never asked for a dry run.
  watch?(rule: ItemRule, event: ItemEvent): RunWatch | null;
  // When what a counting time trigger counts from began (TriggerKind.counts), or null for nothing to count.
  since?(kind: string): Promise<number | null>;
  // Which of `ids` the item still has, for a reference of the app's own (`field`: item/refs.ts ItemOwnRef). Asked by
  // the Rules list only when a rule names one; absent, such a reference is never said to be gone.
  owns?(field: string, ids: readonly string[]): Promise<ReadonlySet<string>>;
  telemetry(events: TelemetryWireEvent[]): Promise<void>;
  hookUrl(ruleId: string): string;
  putAway(): boolean;
  defer(promise: Promise<unknown>): void;
}

// What a run needs: the kit, the item's SQL and its rules.
export interface ItemDeps {
  kit: ItemRoomKit;
  sql: () => Sql;
  store: AutomationStore<ItemRule>;
  // The schedule changed (a run now waits): the room's alarm asks again.
  wake(): void;
  // Whether a rule that is on hears a kind the SQL triggers feed: only then does a writer's window matter.
  fed(): boolean;
  // The item's tier (@liveworkspace/subscription ItemTier), with Pro on: what a run's AI steps and messages spend
  // from. Null with Pro off. The day's runs and the rules are the item's own fixed bounds, which the store holds.
  tier?: ItemTier | null;
}

export type { ItemFillContext };
