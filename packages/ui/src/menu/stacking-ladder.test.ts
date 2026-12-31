import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The stacking ladder (theme.css) and who stands on its top rungs: menus over toasts, toasts over dialogs, a
// confirmation and a hint over the menu they came from (liveworkspace/docs/specs/016-notifications/toasts.md "Stacking
// order", Work Tracker 2088).

const css = readFileSync(new URL('../../../tailwind-config/theme.css', import.meta.url), 'utf8');
const rung = (name: string) => {
  const m = new RegExp(`--z-${name}: (\\d+);`).exec(css);
  if (!m) throw new Error(`no rung --z-${name}`);
  return Number(m[1]);
};

const root = fileURLToPath(new URL('../../../..', import.meta.url));
const read = (path: string) => readFileSync(`${root}/${path}`, 'utf8');
/** A file's z-index, from its `z-[…]` or `z-(…)` classes, as a number. */
const levels = (path: string) =>
  [
    ...read(path).matchAll(
      /(?<![\w-])z-[[(](?:calc\()?(?:var\()?--z-([\w-]+)\)?(?:\+(\d+)\))?[\])]/g,
    ),
  ].map(([, name, more]) => rung(name!) + Number(more ?? 0));
const only = (path: string) => {
  const all = [...new Set(levels(path))];
  expect(all, path).toHaveLength(1);
  return all[0]!;
};

describe('the stacking ladder', () => {
  it('climbs in the order its comment says', () => {
    const order = [
      'canvas',
      'panel',
      'toolbar',
      'chrome',
      'overlay',
      'canvas-modal',
      'modal',
      'popover',
      'toast',
      'menu',
      'hint',
    ].map(rung);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);
  });

  it('puts what opens from a menu over it, a confirmation over that, and a hint over all', () => {
    const toast = only('packages/ui/src/toast/ToastStack.tsx');
    const menu = only('packages/explorer/src/ui/Menu.tsx');
    const submenu = only('packages/workbench/src/components/primitives/MenuFlyoutPanel.tsx');
    const picker = only('packages/workbench/src/components/palette/PaletteDropdown.tsx');
    const shield = only('packages/workbench/src/components/tour/TourShield.tsx');
    const card = only('packages/workbench/src/components/tour/TourPopover.tsx');
    const confirm = only('packages/ui/src/ConfirmPopover.tsx');
    const hint = only('packages/ui/src/hint/HintSurface.tsx');
    expect(toast).toBeGreaterThan(rung('modal'));
    expect(menu).toBeGreaterThan(toast);
    expect(submenu).toBeGreaterThan(menu);
    expect(picker).toBe(submenu);
    expect(shield).toBeGreaterThan(submenu);
    expect(card).toBeGreaterThan(shield);
    expect(confirm).toBeGreaterThan(card);
    expect(hint).toBeGreaterThan(confirm);
  });

  // Every menu drawn over the page (in a portal) takes the menus' rung, so a new one can't slip under the toasts.
  it('has every portalled menu on the menus’ rung', () => {
    // git finds the two fixed strings every match holds, and the exact pattern then reads only those files: a regex
    // search of every .tsx costs seconds of CPU, past the test's time limit on a busy runner. One grep thread, since
    // more spend their CPU contending for the files.
    const files = execFileSync(
      'git',
      [
        '-c',
        'grep.threads=1',
        'grep',
        '-lF',
        '-e',
        'Menu({',
        '-e',
        'role="menu"',
        '--',
        'packages/*.tsx',
        'live*/*.tsx',
      ],
      { cwd: root, encoding: 'utf8' },
    )
      .trim()
      .split('\n')
      .filter((p) => !/\.test\.tsx$|\/e2e\/|apps\/extension\//.test(p))
      .filter((p) => {
        const source = read(p);
        return (
          /use(Control)?Menu\(\{|(^|[^[])role="menu"/m.test(source) &&
          /<Portal>|createPortal\(/.test(source)
        );
      });
    expect(files.length).toBeGreaterThan(8);
    const under = files.filter((p) => !levels(p).some((z) => z >= rung('menu')));
    expect(under).toEqual([]);
  });
});
