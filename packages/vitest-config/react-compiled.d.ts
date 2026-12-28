import type { Plugin } from 'vite';

export function compileReact(
  code: string,
  filename: string,
): Promise<{ code: string; map: unknown }>;
export function reactCompiled(): Plugin[];
