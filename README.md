# Crixs · [crixs.autos](https://crixs.autos)

My personal site about digital manufacturing, industrial IoT, and the path from the factory floor to the cloud.

Explore the interactive globe, follow a production signal through six illustrative scenarios, or decode my nickname on the About page. The site supports English and Simplified Chinese. All scenarios use simulated data.

## Run locally

The site uses plain HTML, CSS, JavaScript, Canvas, and SVG. No build step is required. Serve `site/` as the web root so navigation and shared assets resolve correctly.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

Open [localhost:8000](http://localhost:8000/).

## Deployment

The site runs on Cloudflare Workers Static Assets. Preview and production use separate Workers. The domain names and Worker names in `cloudflare.config.ts` are specific to this site.

Run `node scripts/check.mjs` with Node 24 to check scripts, internal links and bilingual content markers. On `develop`, `bash preview.sh` checks the target without publishing. `bash preview.sh --publish` is the manual fallback.

GitHub Actions checks pull requests without deployment credentials. Pushes to `develop` deploy the committed `site/` to `preview.crixs.autos`. After preview acceptance, merge into `main` to deploy `crixs.autos`. Manual runs use the selected branch after the workflow lands on `main`. Both targets verify the published files and indexing headers. Preview requests no indexing but remains public.

Restrict the `preview` and `production` GitHub environments to `develop` and `main`, respectively. Each needs its own `CLOUDFLARE_API_TOKEN` environment secret and a `CLOUDFLARE_ACCOUNT_ID` environment variable. Configure preview first. Never commit credentials. If a secret is missing, add it in the environment and re-run failed jobs for the latest commit.
