'use client';

// One item's share links, whether it has a password and who may open them (its sign-in rule), for the Share dialog:
// one request when it opens, each change applied at once and taken back on a refusal.

import { useCallback, useEffect, useInsertionEffect, useRef, useState } from 'react';
import {
  SHARE_SIGN_IN_OFF,
  type CreateShareLinkInput,
  type IndexClient,
  type ShareLink,
  type ShareSignInRule,
  type UpdateShareLinkInput,
} from '@liveworkspace/index-client';
import { failureText } from './errors';
import { useChanged } from '../ui/useChanged';

type ShareLinksState = {
  links: ShareLink[];
  passwordSet: boolean;
  // Who may open the item's links (one-explorer-contracts.md "Sharing and access"); off until read.
  signIn: ShareSignInRule;
  // A team item's domain box starts with this (the sharer's own domain), or null.
  suggestedDomain: string | null;
  // A team item's team name, as the index read it from the asker's token; null until read or for none.
  teamName: string | null;
  loading: boolean;
  error: boolean;
  busy: boolean;
  // Reads them again after a failed read: `error` stands, with `loading`, until the answer.
  retry: () => void;
  create: (input: CreateShareLinkInput) => Promise<ShareLink | null>;
  update: (code: string, input: UpdateShareLinkInput) => Promise<boolean>;
  revoke: (code: string) => Promise<boolean>;
  extend: (code: string) => Promise<boolean>;
  setPassword: (password: string | null) => Promise<boolean>;
  // Resolves true once the index took it; false when it refused (said through `onError`).
  setSignIn: (rule: ShareSignInRule) => Promise<boolean>;
};

type Since = { made: ShareLink[]; password: boolean; signIn: boolean };

export function useShareLinks(
  client: IndexClient,
  itemId: string,
  onError: (text: string) => void,
  // The item's name in quotes (“Roadmap”), so a refusal names what it was about.
  named?: string,
): ShareLinksState {
  const forItem = named ? ` for ${named}` : '';
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [passwordSet, setPasswordSet] = useState(false);
  const [signIn, setSignInState] = useState<ShareSignInRule>(SHARE_SIGN_IN_OFF);
  const [suggestedDomain, setSuggestedDomain] = useState<string | null>(null);
  const [teamName, setTeamName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef(links);
  useInsertionEffect(() => {
    latest.current = links;
  });

  // What was made or set here since the read went out: its answer may be older, and never takes them back.
  const since = useRef<Since>({ made: [], password: false, signIn: false });

  const [tries, setTries] = useState(0);
  if (useChanged(client, itemId)) {
    setLoading(true);
    setError(false);
  }
  useEffect(() => {
    let live = true;
    const here = { made: [], password: false, signIn: false } as Since;
    since.current = here;
    client
      .listShareLinks(itemId)
      .then((res) => {
        if (!live) return;
        const listed = new Set(res.links.map((l) => l.code));
        setLinks([...here.made.filter((l) => !listed.has(l.code)), ...res.links]);
        if (!here.password) setPasswordSet(res.passwordSet);
        if (!here.signIn) setSignInState(res.signIn ?? SHARE_SIGN_IN_OFF);
        setSuggestedDomain(res.suggestedDomain ?? null);
        setTeamName(res.teamName ?? null);
        setError(false);
      })
      .catch(() => live && setError(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [client, itemId, tries]);
  const retry = useCallback(() => {
    setLoading(true);
    setTries((n) => n + 1);
  }, []);

  const create = useCallback<ShareLinksState['create']>(
    async (input) => {
      setBusy(true);
      try {
        const { link } = await client.createShareLink(itemId, input);
        since.current.made.unshift(link);
        setLinks((all) => [link, ...all]);
        return link;
      } catch (e) {
        onError(failureText(e, `Couldn’t make a link${forItem}. Try again.`));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client, itemId, onError, forItem],
  );

  // The newest change to each link's field, by `code:field`. A change that settles after a newer one to the same
  // field leaves that field alone: a refusal takes back only the fields it was still the newest change to, and
  // an answer keeps any field changed since it was sent. A refused change's entries go with it; the rest stand
  // until no change is out, since an older answer may still land.
  const newest = useRef(new Map<string, number>());
  // What the index last said each of those fields holds, kept while any change is out: where a refusal goes back to,
  // never to an older change's own value, which may have been refused too.
  const held = useRef(new Map<string, { value: unknown; at: number }>());
  const seq = useRef(0);
  const out = useRef(0);

  // Starts a change to these fields of a link; answers, once it settles, the fields a newer one has changed since
  // (`later`) and what each held at the index before it (`before`).
  const begin = useCallback((code: string, keys: readonly string[]) => {
    const mine = ++seq.current;
    out.current += 1;
    const shown = latest.current.find((l) => l.code === code) as
      Record<string, unknown> | undefined;
    for (const k of keys) {
      const key = `${code}:${k}`;
      newest.current.set(key, mine);
      if (!held.current.has(key)) held.current.set(key, { value: shown?.[k], at: 0 });
    }
    // Read when the answer comes (not inside the state updater, which may run after a newer change settles).
    return (taken: ShareLink | null) => {
      const before = new Map(keys.map((k) => [k, held.current.get(`${code}:${k}`)?.value]));
      const later = new Set<string>();
      for (const [key, at] of newest.current) {
        if (at > mine && key.startsWith(`${code}:`)) later.add(key.slice(code.length + 1));
      }
      for (const k of taken ? keys : []) {
        const word = held.current.get(`${code}:${k}`);
        if (word && word.at < mine)
          held.current.set(`${code}:${k}`, {
            value: (taken as unknown as Record<string, unknown>)[k],
            at: mine,
          });
      }
      if (!taken) {
        for (const k of keys) {
          if (newest.current.get(`${code}:${k}`) === mine) newest.current.delete(`${code}:${k}`);
        }
      }
      out.current -= 1;
      if (out.current === 0) {
        newest.current.clear();
        held.current.clear();
      }
      return { later, before };
    };
  }, []);

  // The index's answer, but for the fields changed since it was asked.
  const land = useCallback((link: ShareLink, later: ReadonlySet<string>) => {
    setLinks((all) =>
      all.map((l) => {
        if (l.code !== link.code) return l;
        const next = { ...link } as Record<string, unknown>;
        for (const k of later) next[k] = (l as Record<string, unknown>)[k];
        return next as ShareLink;
      }),
    );
  }, []);

  const update = useCallback<ShareLinksState['update']>(
    async (code, input) => {
      if (!latest.current.some((l) => l.code === code)) return false;
      const keys = Object.keys(input) as (keyof UpdateShareLinkInput)[];
      const settled = begin(code, keys);
      setLinks((all) => all.map((l) => (l.code === code ? { ...l, ...input } : l)));
      try {
        const { link } = await client.updateShareLink(code, input);
        land(link, settled(link).later);
        return true;
      } catch (e) {
        const { later, before } = settled(null);
        setLinks((all) =>
          all.map((l) => {
            if (l.code !== code) return l;
            const next = { ...l } as Record<string, unknown>;
            for (const k of keys) if (!later.has(k)) next[k] = before.get(k);
            return next as ShareLink;
          }),
        );
        onError(failureText(e, `Couldn’t change that link${forItem}. Try again.`));
        return false;
      }
    },
    [client, onError, forItem, begin, land],
  );

  const revoke = useCallback<ShareLinksState['revoke']>(
    async (code) => {
      const at = latest.current.findIndex((l) => l.code === code);
      const old = latest.current[at];
      since.current.made = since.current.made.filter((l) => l.code !== code);
      setLinks((all) => all.filter((l) => l.code !== code));
      try {
        await client.revokeShareLink(code);
        return true;
      } catch (e) {
        // Back where it was in the list, not at the top (the top is where a new link goes).
        if (old) {
          setLinks((all) =>
            all.some((l) => l.code === code) ? all : [...all.slice(0, at), old, ...all.slice(at)],
          );
        }
        onError(failureText(e, `Couldn’t turn that link off${forItem}. Try again.`));
        return false;
      }
    },
    [client, onError, forItem],
  );

  const extend = useCallback<ShareLinksState['extend']>(
    async (code) => {
      const settled = begin(code, ['expiresAt']);
      try {
        const { link } = await client.extendShareLink(code);
        land(link, settled(link).later);
        return true;
      } catch (e) {
        settled(null);
        onError(failureText(e, `Couldn’t extend that link${forItem}. Try again.`));
        return false;
      }
    },
    [client, onError, forItem, begin, land],
  );

  const setPassword = useCallback<ShareLinksState['setPassword']>(
    async (password) => {
      setBusy(true);
      try {
        const res = await client.setSharePassword(itemId, password);
        since.current.password = true;
        setPasswordSet(res.passwordSet);
        return true;
      } catch (e) {
        onError(failureText(e, `Couldn’t change the password${forItem}. Try again.`));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, itemId, onError, forItem],
  );

  const setSignIn = useCallback<ShareLinksState['setSignIn']>(
    async (rule) => {
      setBusy(true);
      try {
        const res = await client.setShareSignIn(itemId, rule);
        since.current.signIn = true;
        setSignInState(res.signIn);
        return true;
      } catch (e) {
        onError(failureText(e, `Couldn’t change who can open the passes${forItem}. Try again.`));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [client, itemId, onError, forItem],
  );

  return {
    links,
    passwordSet,
    signIn,
    suggestedDomain,
    teamName,
    loading,
    error,
    busy,
    retry,
    create,
    update,
    revoke,
    extend,
    setPassword,
    setSignIn,
  };
}
