import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { archiveEntries, fetchArchive, supplementArchive, toCsv } from '../src/lib/radar-archive.mjs';

const editions = await fetchArchive(fetch, process.env.GITHUB_TOKEN, process.env.RADAR_TAG);
const dataDir = new URL('../src/data/', import.meta.url);
const downloads = new URL('../public/weekly-radar/downloads/', import.meta.url);
await mkdir(dataDir, { recursive: true });
await mkdir(downloads, { recursive: true });
const snapshot = new URL('radar-archive.json', dataDir);
const cached = await readFile(snapshot, 'utf8').catch(error => {
  if (error.code === 'ENOENT') return '[]';
  throw error;
});
await supplementArchive(editions, JSON.parse(cached));
await writeFile(snapshot, JSON.stringify(editions, null, 2) + '\n');
for (const edition of editions) {
  await writeFile(new URL(`${edition.date}.md`, downloads), edition.markdown);
}
await writeFile(new URL('radar-archive.csv', downloads), toCsv(archiveEntries(editions)));
console.log(`Synced ${editions.length} Radar editions (${editions.at(-1).date} to ${editions[0].date}), latest ${editions[0].tag}`);
