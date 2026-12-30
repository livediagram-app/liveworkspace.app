// Sets up a Stripe account for the subscription Worker, and checks it (liveworkspace/docs/specs/019-subscription/
// subscription.md "Stripe"). Safe to run again: everything is found by its lookup key or metadata before anything is
// made. It prints the ids the Worker's vars take.
//
//   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.ts              # make what is missing, then check
//   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.ts --check      # check only: exit 1 on any difference
//   ... --webhook-url https://staging.liveworkspace.app/api/subscription/stripe/webhook   # and the endpoint
//   ... --live                                                               # allow a live key
//
// Pro is one Product with an eligible software tax code, and one monthly Price a member, holding every currency's amount
// from the contract (PRICES), tax included. Prices can't be changed at Stripe, so an amount that differs is reported,
// and `--replace-prices` makes a new Price that takes the lookup key over (subscriptions on the old one keep it).
// The portal: cancel at the period's end, the card, invoices; never the plan or the seats.

import { CURRENCIES, PRICES, type Currency } from '../../../../packages/subscription/src/prices.ts';
import { STRIPE_EVENTS } from '../src/billing/stripe/events.ts';

const API = 'https://api.stripe.com/v1';
const VERSION = '2026-04-22.dahlia';
// The key the £6 a member Price has had since teams first paid by it: Prices keep their keys, so it is not renamed.
const LOOKUP = 'liveworkspace_team_monthly';
// Software as a service, business use.
const PRODUCT = { name: 'Pro', tax_code: 'txcd_10103001', unit_label: 'member' };
const MARK = 'liveworkspace_subscription';

const args = new Set(process.argv.slice(2));
const option = (name: string) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : undefined;
};
const key = process.env.STRIPE_SECRET_KEY?.trim();
if (!key) throw new Error('Set STRIPE_SECRET_KEY (a test key unless --live).');
if (/^(sk|rk)_live_/.test(key) && !args.has('--live'))
  throw new Error('A live key: pass --live to use it.');
const checkOnly = args.has('--check');

type Form = Record<string, string | number | boolean | undefined>;

async function stripe<T>(method: 'GET' | 'POST', path: string, form: Form = {}): Promise<T> {
  const body = new URLSearchParams();
  for (const [name, value] of Object.entries(form))
    if (value !== undefined) body.append(name, String(value));
  const query = method === 'GET' && body.size > 0 ? `?${body}` : '';
  const response = await fetch(`${API}${path}${query}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Stripe-Version': VERSION,
      ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    ...(method === 'POST' ? { body } : {}),
  });
  const json = (await response.json()) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(`${method} ${path}: ${json.error?.message ?? response.status}`);
  return json;
}

type Price = {
  id: string;
  currency: string;
  unit_amount: number;
  tax_behavior: string;
  recurring: { interval: string } | null;
  product: string;
  currency_options?: Record<string, { unit_amount: number; tax_behavior: string }>;
};

/** Minor units: Stripe's amounts are pence and cents. */
const minor = (amount: number) => Math.round(amount * 100);

function priceForm(product: string, transfer: boolean): Form {
  const form: Form = {
    product,
    currency: 'gbp',
    unit_amount: minor(PRICES.GBP),
    tax_behavior: 'inclusive',
    'recurring[interval]': 'month',
    lookup_key: LOOKUP,
    transfer_lookup_key: transfer || undefined,
  };
  for (const currency of CURRENCIES.filter((c) => c !== 'GBP')) {
    const lower = currency.toLowerCase();
    form[`currency_options[${lower}][unit_amount]`] = minor(PRICES[currency]);
    form[`currency_options[${lower}][tax_behavior]`] = 'inclusive';
  }
  return form;
}

/** How a Price differs from the contract, one line each. */
function differences(price: Price): string[] {
  const found: string[] = [];
  if (price.recurring?.interval !== 'month') found.push('not monthly');
  for (const currency of CURRENCIES) {
    const lower = currency.toLowerCase();
    const option =
      lower === price.currency
        ? { unit_amount: price.unit_amount, tax_behavior: price.tax_behavior }
        : price.currency_options?.[lower];
    const want = minor(PRICES[currency as Currency]);
    if (!option) found.push(`${currency}: missing`);
    else {
      if (option.unit_amount !== want)
        found.push(`${currency}: ${option.unit_amount} at Stripe, ${want} here`);
      if (option.tax_behavior !== 'inclusive')
        found.push(`${currency}: tax ${option.tax_behavior}, not inclusive`);
    }
  }
  return found;
}

async function findPrice(): Promise<Price | null> {
  const list = await stripe<{ data: Price[] }>('GET', '/prices', {
    'lookup_keys[0]': LOOKUP,
    'expand[0]': 'data.currency_options',
  });
  return list.data[0] ?? null;
}

async function ensurePrice(): Promise<{ price: Price | null; problems: string[] }> {
  let price = await findPrice();
  if (!price && !checkOnly) {
    const product = await stripe<{ id: string }>('POST', '/products', {
      name: PRODUCT.name,
      tax_code: PRODUCT.tax_code,
      unit_label: PRODUCT.unit_label,
      [`metadata[${MARK}]`]: 'pro',
    });
    await stripe('POST', '/prices', priceForm(product.id, false));
    price = await findPrice();
  }
  if (!price) return { price: null, problems: ['no Price with its lookup key'] };
  let problems = differences(price);
  if (problems.length > 0 && args.has('--replace-prices') && !checkOnly) {
    await stripe('POST', '/prices', priceForm(price.product, true));
    price = await findPrice();
    problems = price ? differences(price) : ['the new Price was not found'];
  }
  // The Product is what a checkout, an invoice and the portal call it.
  if (price) {
    const product = await stripe<{ id: string; name: string }>('GET', `/products/${price.product}`);
    if (product.name !== PRODUCT.name) {
      if (checkOnly) problems = [...problems, `its Product is named "${product.name}"`];
      else await stripe('POST', `/products/${product.id}`, { name: PRODUCT.name });
    }
  }
  return { price, problems };
}

async function ensurePortal(): Promise<string | null> {
  const list = await stripe<{ data: { id: string; metadata: Record<string, string> }[] }>(
    'GET',
    '/billing_portal/configurations',
    { limit: 100 },
  );
  const held = list.data.find((config) => config.metadata?.[MARK]);
  if (held || checkOnly) return held?.id ?? null;
  const made = await stripe<{ id: string }>('POST', '/billing_portal/configurations', {
    'features[subscription_cancel][enabled]': true,
    'features[subscription_cancel][mode]': 'at_period_end',
    'features[payment_method_update][enabled]': true,
    'features[invoice_history][enabled]': true,
    'features[subscription_update][enabled]': false,
    'features[customer_update][enabled]': false,
    'business_profile[headline]': 'liveworkspace Pro',
    [`metadata[${MARK}]`]: '1',
  });
  return made.id;
}

async function ensureWebhook(url: string): Promise<void> {
  const list = await stripe<{ data: { id: string; url: string; enabled_events: string[] }[] }>(
    'GET',
    '/webhook_endpoints',
    { limit: 100 },
  );
  const held = list.data.find((endpoint) => endpoint.url === url);
  if (held) {
    const missing = STRIPE_EVENTS.filter((event) => !held.enabled_events.includes(event));
    console.log(
      `Webhook endpoint ${held.id}${missing.length ? `: missing ${missing.join(', ')}` : ': every event'}`,
    );
    if (missing.length) process.exitCode = 1;
    return;
  }
  if (checkOnly) {
    console.log(`No webhook endpoint for ${url}`);
    process.exitCode = 1;
    return;
  }
  const form: Form = { url, api_version: VERSION };
  STRIPE_EVENTS.forEach((event, at) => (form[`enabled_events[${at}]`] = event));
  const made = await stripe<{ id: string; secret: string }>('POST', '/webhook_endpoints', form);
  // Shown once by Stripe: it goes straight into `wrangler secret put STRIPE_WEBHOOK_SECRET`, never a file.
  console.log(
    `Webhook endpoint ${made.id}. Its signing secret, for STRIPE_WEBHOOK_SECRET: ${made.secret}`,
  );
}

const { price, problems } = await ensurePrice();
console.log(
  `STRIPE_PRICE_PRO = "${price?.id ?? ''}"${problems.length ? `  DIFFERS: ${problems.join('; ')}` : ''}`,
);
if (problems.length) process.exitCode = 1;
const portal = await ensurePortal();
console.log(`STRIPE_PORTAL_CONFIGURATION = "${portal ?? ''}"`);
const webhook = option('--webhook-url');
if (webhook) await ensureWebhook(webhook);
