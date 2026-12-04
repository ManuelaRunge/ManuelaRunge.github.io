import { createMarkdownProcessor } from '@astrojs/markdown-remark';

export const releasesApi = 'https://api.github.com/repos/ManuelaRunge/weekly-radar/releases';

export function editionFromRelease(release) {
  if (release.draft || release.prerelease || !/^radar-\d{8}/.test(release.tag_name || '')) return null;
  const body = String(release.body || '').replace(/\r\n/g, '\n').replace(/\u2014/g, '\u2013');
  const heading = /^# RIDA Radar[^\n]*briefing \((\d{4}-\d{2}-\d{2})\)\s*$/m.exec(body);
  if (!heading) throw new Error(`Missing dated briefing in ${release.tag_name}`);
  const date = heading[1];
  if (new Date(date).toISOString().slice(0, 10) !== date) throw new Error('Invalid edition date');
  const markdown = body.slice(heading.index).trim() + '\n';
  return { date, tag: release.tag_name, publishedAt: release.published_at, markdown };
}

export function archiveFromReleases(releases) {
  const byDate = new Map();
  for (const release of releases) {
    const edition = editionFromRelease(release);
    if (!edition) continue;
    const previous = byDate.get(edition.date);
    // Same-day reruns replace that day's edition; different dates remain separate.
    if (!previous || edition.publishedAt > previous.publishedAt) byDate.set(edition.date, edition);
  }
  const result = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  if (!result.length) throw new Error('No published Radar briefings found');
  return result;
}

export async function fetchArchive(fetcher = fetch, token = '') {
  const releases = [];
  for (let page = 1; ; page++) {
    const response = await fetcher(`${releasesApi}?per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(`Radar archive request failed: ${response.status}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Invalid release listing');
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  return archiveFromReleases(releases);
}

export const dateLabel = date => new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${date}T00:00:00Z`));

function safeLinks() {
  return tree => {
    function visit(node) {
      if (node.properties?.href) {
        try {
          const url = new URL(node.properties.href);
          if (url.protocol !== 'https:' || url.username || url.password) delete node.properties.href;
        } catch { delete node.properties.href; }
      }
      for (const child of node.children || []) visit(child);
    }
    visit(tree);
  };
}

let processorPromise;
export async function renderEdition(markdown) {
  processorPromise ??= createMarkdownProcessor({ rehypePlugins: [safeLinks] });
  const processor = await processorPromise;
  // Page supplies the edition heading. Treat embedded HTML as text.
  const body = markdown.replace(/^# [^\n]*\n/, '').replace(/</g, '&lt;');
  return (await processor.render(body)).code;
}
