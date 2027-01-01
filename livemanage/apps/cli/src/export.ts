// `export`: one person or everyone, each as a file (livemanage/docs/specs/015-api/mcp.md).
import { listPeople, readPerson, resolvePerson } from '@livemanage/agent-verbs';
import { PERSON_FILE, personFile, timelineText } from '@livemanage/person-file';
import type { VerbContext } from '@liveworkspace/agent-verbs/define';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { CliError } from '@liveworkspace/cli-kit/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import type { CliIo } from '@liveworkspace/cli-kit/io';

export type ExportInput = {
  person?: string;
  all?: boolean;
  to: string;
  format?: 'livemanage' | 'md';
};

/** A name as part of a file's name; the id keeps two people of one name apart. */
const fileName = (name: string, id: string) =>
  [
    name
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60),
    id.slice(0, 8),
  ]
    .filter(Boolean)
    .join('-');

export async function exportFiles(
  io: CliIo,
  { api, host, log }: VerbContext<never>,
  { person, all, to, format = 'livemanage' }: ExportInput,
): Promise<{ paths: string[] }> {
  if (Boolean(person) === Boolean(all))
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'export takes one person, or --all for everyone',
      hint: 'livemanage export "Priya Nair" --to backup',
    });
  const people = person ? [await resolvePerson(api, person, host, log)] : await listPeople(api);
  // Only this account may read what is written: these are private notes.
  await io.files.mkdir(to, 0o700);
  const paths: string[] = [];
  for (const { id } of people) {
    const file = await readPerson(api, id);
    const ending = format === 'md' ? '.md' : PERSON_FILE.ending;
    const path = `${withoutTrailingSlashes(to)}/${fileName(file.name, id)}${ending}`;
    await io.files.write(path, format === 'md' ? timelineText(file) : personFile(file));
    paths.push(path);
  }
  return { paths };
}
