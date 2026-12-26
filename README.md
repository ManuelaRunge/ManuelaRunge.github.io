# Manuela Runge's personal website.

Personal website for [Manuela Runge, PhD](https://manuelarunge.github.io/),  infectious disease epidemiologist.

This website was initially created using [Academic Pages (Jekyll)](https://academicpages.github.io/) and in 2026 revised with support from AI-assisted tools and built with [Astro](https://astro.build/). 
AI was used to help draft, restructure, edit, and implement parts of the site's text, layout, styling, and code.

## Weekly Radar

The Radar covers public health news, surveillance bulletins, guidance, programme reports, tools and events. The scanner excludes scientific journal articles, preprints, Swiss TPH items and teaching listings. The site also filters Swiss TPH and teaching listings when importing previously published editions, including cached links and Markdown downloads.

`/weekly-radar/` reads the versioned [`output/public.json` feed](https://raw.githubusercontent.com/ManuelaRunge/weekly-radar/main/output/public.json) from [weekly-radar](https://github.com/ManuelaRunge/weekly-radar). The website keeps all selected links, showing news newest first within each section and upcoming events soonest first. Items with the same date retain their feed order. The page displays titles, source dates, publishers in parentheses, topics and the source-discovery notice. These are discovery leads, not independently verified recommendations. The 24 October 2026 edition remains at `/weekly-radar/archive/2026-10-24/`.

The [scanner](https://github.com/ManuelaRunge/weekly-radar/actions/workflows/radar.yml) is scheduled for Mondays at 06:15 UTC. It updates the public feed and publishes a dated release. The [website build](.github/workflows/deploy.yml) is scheduled for Mondays at 08:15 UTC and runs on pushes to master/main. Each build refreshes the archive, downloads and current page together. Requests retry up to twice on transient server or network failures. Pull requests build and test without deploying.

The two schedules run independently and may be delayed. Check the main page's source date against the newest archive date and the latest scanner release. If a scan finishes after the site build, rerun the website deployment to pick up that release. Feeds older than seven days display a warning.

`src/lib/radar.mjs` validates schema version 1, generation dates, disclosure, the three public sections and each item's title, HTTPS URL, date, publisher and topic. Upstream failures or malformed payloads fail the build, retaining the last deployed site. The scanner determines eligibility and labels for the current page. WHO priority applies to the Markdown briefing.

Run `node --test tests/radar.test.mjs tests/radar-archive.test.mjs` for contract, freshness, link and failure-handling checks, then `npm run build` (requires access to the public feed and releases).


## GitHub Pages publishing

In repository Settings > Pages, keep Build and deployment > Source set to **GitHub Actions**. The workflow publishes the generated `dist/` directory. Publishing directly from the `master` branch serves source files instead and breaks Astro page routes. Production deployments are queued rather than cancelled while publishing.

## Weekly Radar archive

`/weekly-radar/archive/` combines dated briefing links and public feed entries in a searchable list with a CSV download. The newest version of each URL wins. Topics are inferred from titles. The archive omits generic “Highlighted signals and events” links. Dated editions retain their Markdown downloads, and the original curated 24 October edition remains at `/weekly-radar/archive/2026-10-24-curated/`.

`npm run build` first runs `scripts/sync-radar-archive.mjs`. It paginates published releases, extracts briefings and refreshes the JSON snapshot, Markdown files and CSV. Since 9 November 2026, tagged public feeds supply additional entries beyond each briefing's limits. The snapshot caches these by tag and briefing content. Drafts and prereleases are excluded. Same-day reruns use the latest release for that date. Fetch or format errors stop deployment. `GITHUB_TOKEN` is optional locally and supplied in Actions for API rate limits.
