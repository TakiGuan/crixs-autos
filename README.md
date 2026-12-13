# Crixs · [crixs.autos](https://crixs.autos)

My personal site about digital manufacturing, industrial IoT, and the path from the factory floor to the cloud.

Explore the interactive globe, follow a production signal through six illustrative scenarios, or decode my nickname on the About page. The site supports English and Simplified Chinese. All scenarios use simulated data.

## Run locally

Use Node.js 24. The published site is plain HTML, CSS and JavaScript. Markdown, YAML and syntax highlighting run only at build time.

```sh
npm ci --ignore-scripts
npm test
python -m http.server 8000 --bind 127.0.0.1 --directory demo-dist
```

Open [the sample notes](http://localhost:8000/notes/). `npm run demo` builds only the test posts in `demo-dist/`. `npm run build` builds the real site in `dist/`. Both output folders are disposable. Never edit generated pages.

## Write a note

Keep private drafts outside this public repository. Create `content/notes/my-first-note/index.md` only with material safe to share. The folder name is the permanent URL slug. Use lowercase letters, digits and single hyphens.

```markdown
---
title: A first note
summary: A short description for the index and feed.
date: 2026-12-13
category: Personal
tags: [Writing]
lang: en
draft: false
---

The first paragraph goes here.
```

Choose `Manufacturing`, `Engineering` or `Personal`. `draft: true` suppresses a page, not its Git history. An explicit `draft: false` is required for publication. Dates are for sorting, not scheduling. Until a real post is published, production has no Notes navigation entry. Preview shows labeled samples only while `content/notes/` is absent. Once that directory exists, Preview uses the same articles as production.

The original always lives at `/notes/my-first-note/`. For a translation, add `zh.md` or `en.md` for the other language with its own title, summary, language and draft flag. Date, category and tags come from the original. Reference images as `![Description](images/example.webp)` in the same note folder. Only referenced raster images are copied. Strip private metadata before committing. RSS: `/notes/feed.xml`. Sitemap: `/sitemap.xml`.

## Deployment

The site runs on Cloudflare Workers Static Assets. Preview and production use separate Workers. The domain names and Worker names in `cloudflare.config.ts` are specific to this site.

Run `npm test` with Node 24 to check scripts, internal links and bilingual content markers. On `develop`, `bash preview.sh` checks the target without publishing. `bash preview.sh --publish` is the manual fallback.

GitHub Actions checks pull requests without deployment credentials. Pushes to `develop` build and deploy `dist/` from the committed sources to `preview.crixs.autos`. After preview acceptance, merge into `main` to deploy `crixs.autos`. Manual runs use the selected branch after the workflow lands on `main`. Both targets verify the published files and indexing headers. Preview requests no indexing but remains public.

Restrict the `preview` and `production` GitHub environments to `develop` and `main`, respectively. Each needs its own `CLOUDFLARE_API_TOKEN` environment secret and a `CLOUDFLARE_ACCOUNT_ID` environment variable. Configure preview first. Never commit credentials. If a secret is missing, add it in the environment and re-run failed jobs for the latest commit.
