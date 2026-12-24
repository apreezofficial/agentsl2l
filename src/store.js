import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

/** Keeps a town in one JSON file. A save either happens completely or not at all. */
export async function openStore(folder) {
  await mkdir(folder, { recursive: true });
  const file = join(folder, 'town.json');
  const draft = join(folder, 'town.json.new');
  await writeFile(join(folder, '.can-write'), '');

  return {
    file,

    /** The saved town, or undefined if there is none yet. */
    async load() {
      let text;
      try {
        text = await readFile(file, 'utf8');
      } catch (error) {
        if (error.code === 'ENOENT') return undefined;
        throw error;
      }
      try {
        return JSON.parse(text);
      } catch {
        const aside = `${file}.broken-${Date.now()}`;
        await rename(file, aside);
        console.error(`The saved town could not be read. It was kept as ${aside}`);
        return undefined;
      }
    },

    // Synchronous, so it can also run while the process is being stopped.
    save(data) {
      writeFileSync(draft, JSON.stringify(data));
      renameSync(draft, file);
    },
  };
}
