import { mkdir, writeFile } from 'node:fs/promises';
import { fetchArchive } from '../src/lib/radar-archive.mjs';

const editions = await fetchArchive(fetch, process.env.GITHUB_TOKEN);
const dataDir = new URL('../src/data/', import.meta.url);
const downloads = new URL('../public/weekly-radar/downloads/', import.meta.url);
await mkdir(dataDir, { recursive: true });
await mkdir(downloads, { recursive: true });
await writeFile(new URL('radar-archive.json', dataDir), JSON.stringify(editions, null, 2) + '\n');
for (const edition of editions) {
  await writeFile(new URL(`${edition.date}.md`, downloads), edition.markdown);
}
console.log(`Synced ${editions.length} Radar editions (${editions.at(-1).date} to ${editions[0].date})`);
