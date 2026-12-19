# AGENTS.md — ROMA Lab website maintenance rules

> 🔴 **动手前 3 查 → `Claw/tools/action-cards.md` 卡 3（改官网）**：先拉再改 / 隐私红线 / 改完验+push 先过目。卡只做触发，细则见本文。

This file tells any AI agent (or human) how to safely edit this repository.
Read it before making changes. It is the single source of truth for conventions.

## What this repo is

Static site for ROMA Lab, deployed by GitHub Pages from `main`.
No build step, no framework, no package manager. Edit files → commit → push → Pages redeploys in ~1 minute.

Live at: https://roma-ai-lab.site and https://roma-ai-lab.github.io

## Where content lives

| Edit this | To change |
| --- | --- |
| `data/news.json` | News items on home + news page |
| `data/people.json` + `content/people/<slug>.md` | Members (JSON drives cards; md is an optional long bio) |
| `data/projects.json` + `content/projects/<slug>.md` | Projects |
| `data/publications.bib` | Publications (BibTeX) |
| `data/gallery*.json`, `data/videos.json`, `data/reputation.json` | Media, videos, peer quotes |
| `data/settings.json` | Manual link (`manual_url` → `/manual/`, `manual_url_notion` → live Notion draft), news visibility, cutoff |
| `data/venue-tiers.json` | **Generated from `roma.db`** (`roma_db.py venue render`): publication venue → `ROMA T1/T2/T3/T4`; do not hand-edit |
| `data/ccf-by-year.json` | **Generated from `roma.db`**: year-aware CCF overrides (≤2025 = 6th ed., ≥2026 = 7th ed., e.g. ICLR/IJCAI); do not hand-edit |
| `manual/` | Lab Manual: `index.html` portal (generated, do not hand-edit), `versions.json` registry, `<version>/` per archived edition |
| `index.html`, `pages/*.html`, `css/styles.css`, `js/main.js`, `pages/pages.js` | Layout, styles, rendering |
| `pages/venues.html`（`VENUES_CONTENT_START` ↔ `VENUES_CONTENT_END` 之间） | **ROMA Rank：DB 渲染视图，禁止手改内容**。权威在 `Claw/data/roma.db` 的 `venues`/`venue_meta`，改内容走 `roma_db.py venue set ... --publish`（默认不 push）；`venue render --target site` 只重渲染，脚本自动备份 |

## Hard constraints

1. **`manual/` must be kept.** It holds the versioned lab handbook. Structure: `index.html` (portal, **generated — regenerate with the publish script, never hand-edit**), `versions.json` (version registry + Notion live-draft URL), `<version>/` (one archived edition each; entry is `<version>/index.html`). To publish a new edition: export the Notion manual as HTML (zip), then run `python3 /Users/xiangguosun/WorkBuddy/Claw/tools/manual-publish.py <export.zip> --version <id> --title "<title>"` — it unpacks, strips Notion filename hashes, converts standalone Bilibili/YouTube links to iframes, localizes external images, injects a version badge, updates `versions.json` and the portal. The script never commits or pushes; preview first, then commit + push manually.
2. **`content/` must not be deleted.** Member and project detail pages depend on it.
3. **`quiz/` is a separate sub-system.** Any change there needs its own review; never touch it as part of an unrelated edit.
4. **New public pages** require adding the URL to `sitemap.xml` and setting `canonical` + `og:*` meta tags.
5. **Images**: prefer `.avif` for display assets. Gallery thumbnails should be 520px wide (`sips --resampleWidth 520`).
6. **Privacy**: this is a public repo. Never add student grades, phone numbers, internal documents, meeting notes, or any content from the lab's private Notion space. Only publish what the member agreed to make public.

## Member data conventions (`data/people.json`)

- `slug` must be unique, lowercase, hyphenated, and stable (it is the URL: `pages/person.html?slug=<slug>`). Never change an existing slug — it breaks links.
- `status` values in use: `lead`, `student`, `ra`, `partner`, `sc`. Filters and grouping rely on these.
- `role` must stay short enough for one line on a card. Put extra detail in `education`, not in `role`. Example: `Undergraduate Researcher`, not `Undergraduate Researcher (Some Long College Name)`.
- `affiliation` shows the education path, using short codes: e.g. `UCL → SEU`, `CSU → SEU`. If the latest prior education is also Southeast University, write `Southeast University` alone.
- `avatar`: empty string renders a placeholder block. Do not invent a path — a missing file shows a broken image.
- Field order used across entries: `name, slug, role, email, site, avatar, topics, affiliation, status, education, selected_publications, awards, placement`.
- Arrays are written inline when short: `"topics": ["A","B","C"]`.

## Editing workflow

```bash
cd <repo>
git pull --ff-only origin main

# make changes...

python3 -c "import json,glob; [json.load(open(f)) for f in glob.glob('data/*.json')]"   # validate JSON
node --check js/main.js && node --check pages/pages.js                                   # validate JS if touched

python3 -m http.server 8000        # then open http://localhost:8000
# pages use fetch() for data; opening .html via file:// will NOT work

git add -- <explicit files only> && git commit -m "<concise message>" && git push origin main
```

Never use `git add -A` — there are untracked housekeeping files in this clone (`.DS_Store`, `.github/`, `quiz/tools/__pycache__/`) that must not be committed.

**One-command helper (recommended)**: `python3 /Users/xiangguosun/WorkBuddy/Claw/tools/site-publish.py --files <files...> --message "<msg>"` — dry-run only validates and lists the change list; add `--apply` **after** the professor approves the list to commit + push + verify. The script hard-codes two lessons: push success = the commit range returned by `git push` (never `git ls-remote` to re-check); a stale first verify = deploy window, auto-retry every 15s up to 3 rounds (not a failure).

After pushing, verify the deployed content, not just the push result. `site-publish.py --apply` now derives a substring that is new in this diff (present in the new file, absent in the old) **before committing**, and verifies it on both hosts after push — so a hit proves the new version is live. Never hand-roll a curl/Python verification loop; use the built-in one:

```bash
# after --apply (automatic); or standalone re-check at any time:
python3 /Users/xiangguosun/WorkBuddy/Claw/tools/site-publish.py \
  --verify-only --expect '{"data/people.json": "Former RA / Ph.D. Student"}'
```

The helper has 5 rounds × 15s retry, cache-busting timestamps, gzip decompression, and both hosts — a stale first response is the deploy window (github.io refreshes first, EdgeOne custom domain lags ~tens of seconds), **not** a failed push. Do not treat it as failure before the retries run out, and never re-check with `git ls-remote`. If no `--expect` is given and nothing can be derived, the helper says so explicitly — it does NOT claim "verified". Ask the user to hard-refresh (Cmd/Ctrl+Shift+R) when checking visuals.

## Git and credentials

- `git config http.version HTTP/1.1` is required in this clone; HTTP/2 pushes have failed here before.
- Credentials live in the OS keychain. Never write tokens into any file in this repo.
- Use a fine-grained PAT scoped to this single repository (`Contents: read and write`), never a classic token.
- Only one session should push at a time. If two agents work on this repo concurrently, pull before committing and resolve conflicts rather than force-pushing.

## Footer consistency (2026-12-18)

All public pages (`index.html`, `pages/*.html`, `r/*.html`) must use the exact same footer as `index.html`: `<footer role="contentinfo">` → `<div class="container foot">` → `<div class="foot-left">` with the ROMA glyph, copyright `<span id="year">`, ICP filing `粤ICP备2025495736号`, beian icon, public-security filing `粤公网安备44030002008688号`, and the `#to-top` button. **When creating a new page, copy this entire footer block from `index.html` — do not hand-write a variant.** `404.html`, `quiz/` and `manual/` are excluded (standalone subsystems / error page).

Verify before every publish:

```bash
python3 /Users/xiangguosun/WorkBuddy/Claw/tools/check-footer.py
```

Footer responsive styling lives in `css/styles.css` under `/* ----- Footer ----- */` — change it there for the whole site, never per-page.

## Rendering notes

- `js/main.js` renders the home page; `pages/pages.js` renders the standalone pages. Member cards are rendered by `personCardHome()` and `personCard()` — keep the two in sync when changing card markup.
- Home member grid (`.v-scroll`) is capped at 520px and scrolls internally, so adding members does not stretch the page.
- The home news panel height follows the left hero column (`fitHomeNewsToHero()`), clipped with a bottom fade. Do not reintroduce a fixed item count.
- Member cards show Email/Profile as small icon buttons next to the name (`ICON_MAIL`, `ICON_PERSON`). Do not move them back to a bottom action row — it made card bottoms uneven.

## What "done" means

1. JSON/JS validated.
2. Previewed locally over HTTP (not `file://`).
3. Committed with a message that says what changed and why.
4. Pushed to `main`.
5. Deployed files verified via curl with a cache-busting query string.
