import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveFromReleases, editionFromRelease, fetchArchive, renderEdition } from '../src/lib/radar-archive.mjs';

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

test('renders links and emphasis but neutralizes HTML and unsafe URLs', async () => {
  const html = await renderEdition(release().body + '\n<script>alert(1)</script>\n\n[Bad](javascript:alert%281%29)\n\n**Date**\n');
  assert.ok(html.includes('href="https://example.org/report"'));
  assert.ok(html.includes('<strong>Date</strong>'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('<h1'));
});
