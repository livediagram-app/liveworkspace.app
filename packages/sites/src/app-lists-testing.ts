// Finds the lists that name the apps in the repository's own code, for app-lists-guard.test.ts: an array, an object or a
// union type of four or more of them. Test support alone: nothing the apps ship imports it.
import { parseSourceFiles } from '@liveworkspace/source-ast';
import {
  isArrayLiteralExpression,
  isCallExpression,
  isIdentifier,
  isLiteralTypeNode,
  isObjectLiteralExpression,
  isPropertyAssignment,
  isStringLiteral,
  isUnionTypeNode,
  type Node,
} from 'typescript/ast';
import { APP_NAMES, type AppName } from './index';

/** A list that leaves an app out: where it starts, and the apps it leaves out. */
export type AppList = { file: string; line: number; missing: AppName[] };

// Fewer than this is a few apps picked for one thing, not a list of the apps.
const LIST_MIN = 4;

// The properties a row names its app by (`{ app: 'liveplanner', ... }`).
const ROW_KEYS: ReadonlySet<string> = new Set(['app', 'id', 'key', 'name', 'site', 'value']);

const appNamed = (id: string | undefined): AppName | undefined =>
  APP_NAMES.find((app) => id === app || id === `${app}.app`);

const textOf = (node: Node | undefined): string | undefined =>
  node && (isStringLiteral(node) || isIdentifier(node)) ? node.text : undefined;

/** The app one entry is about: the entry itself, an object's key, or a row's own `app`, first value or argument. */
function appOf(entry: Node): AppName | undefined {
  if (isStringLiteral(entry)) return appNamed(entry.text);
  if (isLiteralTypeNode(entry)) return appNamed(textOf(entry.literal));
  if (isPropertyAssignment(entry)) return appNamed(textOf(entry.name));
  if (isArrayLiteralExpression(entry)) return appNamed(textOf(entry.elements[0]));
  if (isCallExpression(entry)) return appNamed(textOf(entry.arguments[0]));
  if (!isObjectLiteralExpression(entry)) return undefined;
  for (const property of entry.properties) {
    if (!isPropertyAssignment(property) || !ROW_KEYS.has(textOf(property.name) ?? '')) continue;
    const app = isStringLiteral(property.initializer) && appNamed(property.initializer.text);
    if (app) return app;
  }
  return undefined;
}

function entriesOf(node: Node): readonly Node[] | null {
  if (isArrayLiteralExpression(node)) return node.elements;
  if (isUnionTypeNode(node)) return node.types;
  if (isObjectLiteralExpression(node)) return node.properties;
  return null;
}

/** Every list in `files` that leaves an app out, in file order. `file` is how each is named, `path` where it is. */
export function appListsMissingOne(files: readonly { file: string; path: string }[]): AppList[] {
  const lists: AppList[] = [];
  parseSourceFiles(files.map(({ path }) => path)).forEach((source, i) => {
    const visit = (node: Node): void => {
      const entries = entriesOf(node);
      if (entries && entries.length >= LIST_MIN) {
        const named = new Set(entries.map(appOf));
        const missing = APP_NAMES.filter((app) => !named.has(app));
        if (missing.length > 0 && APP_NAMES.length - missing.length >= LIST_MIN) {
          const line = source.text.slice(0, node.getStart(source)).split('\n').length;
          lists.push({ file: files[i]!.file, line, missing });
        }
      }
      node.forEachChild(visit);
    };
    source.forEachChild(visit);
  });
  return lists;
}
