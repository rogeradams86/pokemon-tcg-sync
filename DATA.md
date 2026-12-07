# Card data is a GitHub Release, not a git tree

The daily workflow builds the JSON under `data/` and uploads it to the rolling
release tag `tcg-data`. Those files are listed in `.gitignore`. They are not
committed. A fresh clone has `data/.gitkeep` only. Run the fetch scripts, or
download a release, when you need the dump.

Stable download URLs (replaced each successful run):

```text
https://github.com/rogeradams86/pokemon-tcg-sync/releases/download/tcg-data/manifest.json
https://github.com/rogeradams86/pokemon-tcg-sync/releases/download/tcg-data/cards-all.json
https://github.com/rogeradams86/pokemon-tcg-sync/releases/download/tcg-data/raw-cards.json
https://github.com/rogeradams86/pokemon-tcg-sync/releases/download/tcg-data/tcg-cards-index.json
https://github.com/rogeradams86/pokemon-tcg-sync/releases/download/tcg-data/tcg-cards-chunk-1.json
https://github.com/rogeradams86/pokemon-tcg-sync/releases/latest/download/manifest.json
```

`manifest.json` lists every asset. Chunk files are only the ones named by
`tcg-cards-index.json`. Older chunk numbers are not re-uploaded. The tree on
2026-12-06 still had `tcg-cards-chunk-6.json` through `tcg-cards-chunk-39.json`
even though the index named five chunks. Those 34 files were leftovers from
earlier runs (`git add data/` never deleted them). The theme sections that HEAD
chunk 1 through 60 were loading them.

The workflow deletes the previous `tcg-data` release and tag, then creates them
again, so only one dump is stored as release assets. That deletes a tag. It
does not rewrite commits and it is not a force-push of `main`.

Until the first successful run after this lands, the release URLs 404. Re-run
**Daily Pokemon TCG Data Update** if that happens.

## Old raw GitHub URLs

These used to be the committed paths. After this is on `main` they 404:

```text
https://raw.githubusercontent.com/rogeradams86/pokemon-tcg-sync/main/data/<file>.json
```

Same file names as the release assets, except `card-sets.json` (see below).
`https://raw.githubusercontent.com/.../<commit-sha>/data/<file>.json` still
works for commits that contained the file. The blobs stay in history. Removing
them from history needs a separate rewrite, which this change does not do.

`raw.githubusercontent.com` sends `Access-Control-Allow-Origin: *`.
`github.com/releases/download` redirects to `release-assets.githubusercontent.com`,
which does not. A browser page on another origin cannot `fetch` the release
assets. `curl` and GitHub Actions can.

## Who reads the files

Produced by `.github/workflows/sync-data.yml`:

| File | Writer |
| --- | --- |
| `data/raw-cards.json` | `scripts/fetch-cards.js` |
| `data/cards-all.json` | workflow step, array of cards from `raw-cards.json` |
| `data/card-sets.json` | workflow step, `sets` array from `raw-cards.json` |
| `data/pricing-raw.json` | `scripts/fetch-pricing.js` |
| `data/tcg-cards-chunk-N.json`, `data/tcg-cards-index.json` | `scripts/merge-data.js` |
| `data/summary.json` | workflow step, from the index |
| `data/manifest.json` | `scripts/prepare-release.js` |

Local readers, all of the files on disk after a build, not of the git blob:

- `scripts/merge-data.js` reads `raw-cards.json` and `pricing-raw.json`
- `scripts/upload-shopify.js` reads `data/*.json` except names containing `raw-`. The daily workflow does not run it.
- `debug-pricing.js` reads `pricing-raw.json` and `cards-all.json`
- `scripts/debug-pricing.js` reads `pricing-raw.json`

No other repository under `rogeradams86` fetches these paths. Checked:
`pokepals-repricer`, `pokepals-buylist`, `pokepals-scheduler`, `pokepals-pipedrive`,
`pokepals-raffle-app`, `pokepals-pulls`, `pokepals-bot`. Public GitHub code search
has no `rogeradams86/pokemon-tcg-sync` consumers. Deployed Cloudflare workers on
the PokePals account (`pokepals-buylist`, `pokepals-tcg`, `pokepals-scheduler`,
`pokewallet`, `pipedrive`, `shopify-login`, `shopify-404-worker`,
`shopify2discord`, `shopifysitebuilder`) do not reference this repo.
`pokepals-scheduler` does not dispatch this workflow. The workflow's own cron
does (`0 6 * * *`).

Shopify theme **PokePals – Signup Popup** (live) still has two sections that
fetch the old raw URLs. They are not on a page template:

- `sections/buylist-json-form-cm.liquid` (section name `PTCG Buylist v2.5.0`)
- `sections/buylist-test.liquid` (section name `PTCG Buylist v2.5.1`)

Both hardcode:

- `.../main/data/tcg-cards-index.json`
- `.../main/data/card-sets.json` (this file was already absent, and the section ignores that failure)
- `.../main/data/tcg-cards-chunk-1.json` through `chunk-60.json` (HEAD, then GET the ones that answer)

The unpublished theme named `main` has the same `buylist-json-form-cm.liquid` URLs.

Live pages do not use those sections:

- `/pages/buylist` (`templates/page.buylist.json`) is the Card Companion app block
- the buylist test template loads `https://pokepals-buylist.pokepals.workers.dev/embed.js`

`cards-all.json` and `raw-cards.json` have no external URL consumer. The theme
copies under `assets/tcg-cards-*.json` are an old Shopify upload. The daily
workflow does not refresh them, and the sections above do not read them.

Do not point those sections at the release URLs without a same-origin host.
Release assets fail browser CORS. If a page needs the dump again, serve it from
the shop (the existing `scripts/upload-shopify.js` path) or change the section
before enabling it. This repository does not edit the theme.
