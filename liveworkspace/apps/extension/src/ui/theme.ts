// Light or dark (extension.md "Accessibility and look"): the person's choice, else the browser's.
import { useEffect, useState } from 'react';
import type { Appearance } from '../shared/types';
import { onSettings, readSettings, type Settings } from '../shared/settings';

const prefersDark = () => globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

export function appearanceOf(choice: Settings['appearance']): Appearance {
  if (choice === 'light' || choice === 'dark') return choice;
  return prefersDark() ? 'dark' : 'light';
}

/** The appearance in force, kept on `root`'s `dark` class. */
export function useAppearance(
  root: HTMLElement | null = globalThis.document?.documentElement ?? null,
): Appearance {
  const [choice, setChoice] = useState<Settings['appearance']>('system');
  const [system, setSystem] = useState(prefersDark());
  useEffect(() => {
    void readSettings().then((s) => setChoice(s.appearance));
    const off = onSettings((s) => setChoice(s.appearance));
    const query = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    const listen = () => setSystem(query?.matches ?? false);
    query?.addEventListener('change', listen);
    return () => {
      off();
      query?.removeEventListener('change', listen);
    };
  }, []);
  const appearance: Appearance = choice === 'system' ? (system ? 'dark' : 'light') : choice;
  useEffect(() => {
    root?.classList.toggle('dark', appearance === 'dark');
  }, [root, appearance]);
  return appearance;
}
