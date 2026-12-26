import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { feedUrl, inScope, requestRadar } from './radar-source.mjs';

export const releasesApi = 'https://api.github.com/repos/ManuelaRunge/weekly-radar/releases';

export function editionFromRelease(release) {
  if (release.draft || release.prerelease || !/^radar-\d{8}/.test(release.tag_name || '')) return null;
  const body = String(release.body || '').replace(/\r\n/g, '\n').replace(/\u2014/g, '\u2013');
  const heading = /^# RIDA Radar[^\n]*briefing \((\d{4}-\d{2}-\d{2})\)\s*$/m.exec(body);
  if (!heading) throw new Error(`Missing dated briefing in ${release.tag_name}`);
  const date = heading[1];
  if (new Date(date).toISOString().slice(0, 10) !== date) throw new Error('Invalid edition date');
  const markdown = body.slice(heading.index).split('\n')
    .filter(line => !/^[-*] /.test(line) || inScope({ title: line }))
    .join('\n').trim() + '\n';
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

export async function fetchArchive(fetcher = fetch, token = '', expectedTag = '') {
  const releases = [];
  const headers = { Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  for (let page = 1; ; page++) {
    const response = await requestRadar(fetcher, `${releasesApi}?per_page=100&page=${page}`, 30000, headers);
    if (!response.ok) throw new Error(`Radar archive request failed: ${response.status}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Invalid release listing');
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  // The paginated listing can lag behind a just-published release.
  if (expectedTag && !releases.some(r => r.tag_name === expectedTag && !r.draft && !r.prerelease)) {
    const response = await requestRadar(fetcher, `${releasesApi}/tags/${encodeURIComponent(expectedTag)}`, 30000, headers);
    if (!response.ok) throw new Error(`Expected Radar release unavailable: ${response.status}`);
    const release = await response.json();
    if (release.tag_name !== expectedTag || !editionFromRelease(release)) throw new Error('Unexpected Radar release');
    releases.push(release);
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

const topics = [
  ['Malaria & subnational planning', /malaria|malvax|subnational tailor|stratification|\bsnt\b/i],
  ['Neglected tropical diseases', /\bntds?\b|neglected tropical|river blindness|leishman|onchocer|filari|trachoma|schistosom|rabies/i],
  ['Vaccines & immunisation', /vaccin|immuni[sz]|measles/i],
  ['Decision-making', /decision[- ](making|analysis|support)|priority[- ]setting|cost[- ]effectiveness/i],
  ['Policy & guidelines', /guidelines?|guidance|recommendation|policy|financing|funding|strategy/i],
  ['Modelling & methods', /modell?ing|epidemiolog|statistic|forecast|data analy/i],
  ['Outbreaks & surveillance', /outbreak|surveillance|ebola|bundibugyo|marburg|cholera|yellow fever|dengue|chikungunya|\bmers\b|mpox|influenza|covid|polio|virus/i],
  ['Digital health & data', /digital|\bdata\b|\bAI\b|dashboard|IASO|OpenHEXA/i],
  ['Meetings & events', /meeting|conference|congress|webinar|workshop|symposium/i],
];

// The short briefing can omit links that were on the website that week.
export async function supplementArchive(editions, cached = [], fetcher = fetch) {
  const saved = new Map(cached.map(e => [e.tag, e]));
  for (const edition of editions) {
    if (edition.date < '2026-11-09') continue; // Earlier releases predate public.json.
    const old = saved.get(edition.tag);
    if (old?.markdown === edition.markdown && Array.isArray(old.extraEntries)) {
      edition.extraEntries = old.extraEntries.filter(inScope);
      continue;
    }
    const url = feedUrl(edition.tag);
    const response = await requestRadar(fetcher, url, 15000);
    if (!response.ok) throw new Error(`Cannot fetch Radar index for ${edition.date}: ${response.status}`);
    const feed = await response.json();
    if (feed.generated_date !== edition.date || ![1, 2].includes(feed.schema_version) || !Array.isArray(feed.sections)) {
      throw new Error(`Unexpected Radar index for ${edition.date}`);
    }
    const inBrief = new Set(archiveEntries([edition]).map(entry => entry.url));
    edition.extraEntries = [];
    for (const section of feed.sections) {
      const type = ['upcoming', 'webinars'].includes(section.id) ? 'Event' : 'News';
      for (const { date, title, publisher, url } of section.items) {
        if (!inBrief.has(url) && inScope({ title, publisher, url })) {
          edition.extraEntries.push({ date, title, publisher, url, type });
        }
      }
    }
  }
}

// One row per link across all editions. The newest edition's wording wins.
export function archiveEntries(editions) {
  const seen = new Map();
  function add({ date, type, title, url: rawUrl, publisher }) {
    if (!inScope({ title, publisher, url: rawUrl })) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))
        || new Date(date).toISOString().slice(0, 10) !== date) return;
    if (typeof title !== 'string' || !title.trim() || typeof publisher !== 'string') return;
    if (!URL.canParse(rawUrl) || /[\s<>]/.test(rawUrl)) return;
    const link = new URL(rawUrl);
    if (link.protocol !== 'https:' || link.username || link.password) return;
    for (const key of [...link.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|_hsenc$|_hsmi$)/i.test(key) || (link.hostname === 'mailchi.mp' && key === 'e')) {
        link.searchParams.delete(key);
      }
    }
    const url = link.href;
    if (seen.has(url) || /^highlighted signals and events$/i.test(title)) return;
    const topic = topics.find(([, re]) => re.test(title))?.[0] ?? 'Other';
    seen.set(url, { date, type, topic, title, publisher, url });
  }
  for (const edition of [...editions].sort((a, b) => b.date.localeCompare(a.date))) {
    let type = 'News';
    for (const line of edition.markdown.split('\n')) {
      if (line.startsWith('## ')) type = /event|webinar|seminar|conference/i.test(line) ? 'Event' : 'News';
      const m = /^- \*\*(\d{4}-\d{2}-\d{2})(?: · ([^*]+?):)?\*\* \[(.+?)\]\((https:\/\/[^\s<>]+)\)(?: \((.+)\)| [–-] (.+))?\s*$/.exec(line);
      if (!m) continue;
      const [, date, source, title, rawUrl, publisher, legacyPublisher] = m;
      add({ date, type, title, url: rawUrl, publisher: publisher || source || legacyPublisher || '' });
    }
    for (const item of edition.extraEntries ?? []) add(item);
  }
  return [...seen.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function toCsv(rows) {
  const keys = ['date', 'type', 'topic', 'title', 'publisher', 'url'];
  // Prefix formula characters so spreadsheets treat titles as text.
  const cell = value => `"${String(value).replace(/^(?=\s*[=+\-@]|[\t\r\n])/, "'").replaceAll('"', '""')}"`;
  return '\ufeff' + [keys, ...rows.map(row => keys.map(key => row[key]))]
    .map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
