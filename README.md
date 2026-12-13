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

On `develop`, `bash preview.sh` checks the deployment plan for the committed `site/` directory without publishing. Only `bash preview.sh --publish` deploys that preview. Preview responses request that search engines skip indexing; the preview is still public.
