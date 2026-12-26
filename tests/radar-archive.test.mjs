import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveEntries, toCsv, archiveFromReleases, editionFromRelease, fetchArchive, renderEdition, supplementArchive } from '../src/lib/radar-archive.mjs';

const release = (date = '2026-12-04', extra = {}) => ({
  tag_name: `radar-${date.replaceAll('-', '')}T182507Z-123-1`, published_at: `${date}T18:25:10Z`,
  body: `# RIDA Radar – briefing (${date})\n\n## News\n- [Research](https://example.org/report) (WHO)\n`, ...extra,
});

test('imports old and clean release formats without operational sections', () => {
  const clean = release();
  const old = release('2026-12-04', { body: '# Run notes\n## Run summary\nTechnical notes\n## Collection status\nErrors\n## Briefing\n' + clean.body });
  assert.deepEqual(editionFromRelease(old), editionFromRelease(clean));
  assert.ok(!editionFromRelease(old).markdown.includes('Collection status'));
  assert.equal(editionFromRelease(release('2026-12-04', { draft: true })), null);
  assert.equal(editionFromRelease(release('2026-12-04', { prerelease: true })), null);
});

test('keeps dated editions newest first and chooses latest same-day rerun', () => {
  const rerun = release('2026-12-04', { published_at: '2026-12-04T20:00:00Z', tag_name: 'radar-20261204-rerun' });
  const result = archiveFromReleases([release(), release('2026-11-30'), rerun]);
  assert.deepEqual(result.map(x => x.date), ['2026-12-04', '2026-11-30']);
  assert.equal(result[0].tag, rerun.tag_name);
});

test('paginates beyond 100 releases and fails closed on API or format errors', async () => {
  const calls = [];
  const result = await fetchArchive(async url => {
    calls.push(url);
    return { ok: true, json: async () => calls.length === 1 ? Array(100).fill(release()) : [release('2026-11-30')] };
  });
  assert.equal(calls.length, 2);
  assert.equal(result.length, 2);
  await assert.rejects(fetchArchive(async () => ({ ok: false, status: 403 })), /403/);
  assert.throws(() => archiveFromReleases([release('2026-12-04', { body: 'No briefing' })]), /Missing/);
  assert.throws(() => archiveFromReleases([]), /No published/);
});

test('a scanner trigger includes a just-published release even if the list is stale', async () => {
  const current = release();
  const list = [release('2026-11-30')];
  const fetcher = async url => ({ ok: true, json: async () =>
    url.endsWith('/tags/' + current.tag_name) ? current : list });
  const editions = await fetchArchive(fetcher, '', current.tag_name);
  assert.deepEqual(editions.map(e => e.date), ['2026-12-04', '2026-11-30']);
  await assert.rejects(fetchArchive(fetcher, '', 'radar-20261204-unknown'), /Unexpected Radar release/);
  const newer = release('2026-12-04', { tag_name: 'radar-20261204-two', published_at: '2026-12-04T19:00:00Z' });
  list.push(newer);
  assert.equal((await fetchArchive(fetcher, '', current.tag_name))[0].tag, newer.tag_name);
});

test('renders links and emphasis but neutralizes HTML and unsafe URLs', async () => {
  const html = await renderEdition(release().body + '\n<script>alert(1)</script>\n\n[Bad](javascript:alert%281%29)\n\n**Date**\n');
  assert.ok(html.includes('href="https://example.org/report"'));
  assert.ok(html.includes('<strong>Date</strong>'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('<h1'));
});

test('merges editions into one deduplicated, topic-tagged list and safe CSV', () => {
  const older = { date: '2026-10-24', markdown: '- **2026-10-23 · WHO:** [Global dengue guidance](https://example.org/a) – note.\n' };
  const newer = { date: '2026-12-04', markdown: '## Priority updates\n- **2026-12-01** [=Malaria report](https://example.org/b) (WHO)\n## Upcoming events\n- **2027-01-05** [Vaccine meeting (online)](https://example.org/c) (AMMnet)\n- **2026-10-23** [Global dengue guidance](https://example.org/a) (WHO)\n' };
  const rows = archiveEntries([older, newer]);
  assert.deepEqual(rows.map(r => [r.url.slice(-1), r.type]), [['c', 'Event'], ['b', 'News'], ['a', 'Event']]);
  assert.equal(rows[1].topic, 'Malaria & subnational planning');
  assert.equal(archiveEntries([older])[0].publisher, 'WHO');
  assert.ok(toCsv(rows).includes(`"'=Malaria report"`));
});

test('recovers historic publishers, preserves distinct fragments and rejects unsafe entries', () => {
  const markdown = [
    '## Webinars & online seminars',
    '- **2026-11-01** [Panel](https://example.org/(abc)?utm_source=x) – Network',
    '## News',
    '- **2026-10-29** [Report](https://example.org/issue#a) (WHO)',
    '- **2026-10-29** [Guidance](https://example.org/issue#b) (WHO)',
    '- **2026-10-29** [Secret](https://user:password@example.org/) (News)',
    '- **2026-02-30** [Invalid date](https://example.org/bad) (News)',
  ].join('\n');
  const rows = archiveEntries([{ date: '2026-10-30', markdown }]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].url, 'https://example.org/(abc)');
  assert.equal(rows[0].type, 'Event');
  assert.equal(rows[0].publisher, 'Network');
  assert.equal(rows[1].type, 'News');
  const csv = toCsv([{ ...rows[0], title: '  =test,"quoted"' }]);
  assert.ok(csv.includes(`"'  =test,""quoted"""`));
});

test('weekly imports filter historical briefings and fresh and cached public links', async () => {
  const raw = release();
  raw.body += [
    '## Upcoming events',
    '- **2027-01-21** [Professional Development Learning Series](https://example.org/series) (ASTMH Events)',
    '- **2027-01-22** [Leadership](https://www.swisstph.ch/en/postgraduate) (Partner)',
    '- **2027-01-23** [Last day to claim CME credit](https://example.org/cme) (ASTMH Events)',
    '- **2027-01-24** [Annual meeting](https://example.org/meeting) (AMMnet)',
  ].join('\n');
  const [edition] = archiveFromReleases([raw]);
  assert.doesNotMatch(edition.markdown, /Learning Series|Leadership|CME/);
  assert.match(edition.markdown, /Annual meeting/);
  const event = { date: '2027-01-24', publisher: 'Partner', title: 'Panel', url: 'https://example.org/panel' };
  const hidden = { ...event, title: 'Malaria short course', url: 'https://example.org/class' };
  const index = { schema_version: 1, generated_date: edition.date,
    sections: [{ id: 'upcoming', items: [hidden, event, { ...event, publisher: 'Swiss TPH Events' }] }] };
  await supplementArchive([edition], [], async () => ({ ok: true, json: async () => index }));
  assert.deepEqual(edition.extraEntries, [{ ...event, type: 'Event' }]);
  const cached = { ...edition, extraEntries: [...edition.extraEntries, hidden] };
  await supplementArchive([edition], [cached], async () => assert.fail('unexpected download'));
  assert.equal(edition.extraEntries.length, 1);
  const csv = toCsv(archiveEntries([edition]));
  assert.match(csv, /Annual meeting/);
  assert.match(csv, /Panel/);
  assert.doesNotMatch(csv, /Swiss TPH|course|Learning Series|Leadership|CME/);
});

test('includes links omitted from briefings, caching only matching releases', async () => {
  const edition = { date: '2026-12-26', tag: 'radar-20261226-one', markdown: '' };
  const index = { schema_version: 1, generated_date: edition.date, sections: [
    { id: 'previous_week', items: [{ date: '2026-12-03', title: 'Surveillance', publisher: 'Bluesquare', url: 'https://example.org/report' }] },
  ] };
  await supplementArchive([edition], [], async url => {
    assert.ok(url.endsWith('/radar-20261226-one/output/public.json'));
    return { ok: true, json: async () => index };
  });
  const copy = { ...edition, extraEntries: undefined };
  await supplementArchive([copy], [edition], async () => assert.fail('unexpected download'));
  assert.equal(archiveEntries([copy])[0].publisher, 'Bluesquare');
  await assert.rejects(supplementArchive([{ ...copy, tag: 'radar-20261226-rerun' }], [edition],
    async () => ({ ok: false, status: 503 })), /503/);
});
