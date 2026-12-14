# Deployment

OpenSTT is a fully static site. `npm run build` writes plain
HTML/CSS/JS to `out/` - there is no server process and nothing to
configure. Model weights are downloaded by visitors' browsers from
Hugging Face on first transcription and cached there.

## Cloudflare Workers (recommended)

```bash
npm ci
npx wrangler login
npm run cf:deploy    # next build && wrangler deploy
```

> **Node 22 required for Wrangler deploys.** Current Wrangler needs
> Node `>=22.19.0`. The repo `.nvmrc` pins `22` so Cloudflare/GitHub
> build environments select it automatically. Locally, run
> `nvm use` (or install Node 22) before `cf:deploy`; plain
> `npm run build` still works on Node 20.

`wrangler.jsonc` serves `out/` as Workers Static Assets
(`assets.directory = "./out"`), so the free Workers plan is plenty.
`public/_headers` is copied into `out/_headers` and sends
COOP/COEP headers, enabling multi-threaded WASM for Whisper.

For CI deploys, `.github/workflows/deploy-cloudflare.yml` runs
manually (workflow_dispatch) with `cloudflare/wrangler-action@v3`;
add repository secrets `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` before using it.

Custom domain: attach it to the Worker (Workers -> open-stt ->
Settings -> Domains & Routes) - no code change needed, the build is
path-agnostic when `NEXT_PUBLIC_BASE_PATH` is unset.

## GitHub Pages (fallback)

Live site (Cloudflare Workers):
https://openstt.prashantjagtap06532.workers.dev/

As a fallback, this repository also publishes at
https://prashantjagtap2909.github.io/openstt/ via the included
`.github/workflows/deploy-pages.yml` workflow (enable it once in
Settings -> Pages -> Source: GitHub Actions). The workflow sets
`NEXT_PUBLIC_BASE_PATH=/openstt` automatically for the project-site
sub-path; routes are folder-style thanks to `trailingSlash: true`.

## Any static host or Docker

```bash
npm run build        # outputs to out/
docker build -t openstt .
docker run --rm -p 8080:80 openstt
```

Serve `out/` with any static file server (Nginx, Caddy, Vercel,
Netlify...). No rewrite rules required: every route is a folder with
an `index.html`.

## Notes for self-hosters

- **HTTPS recommended** - transcripts and recordings live in each
  visitor's browser storage, scoped to your origin. Changing the
  origin means fresh storage (export transcripts before migrating).
- **First-transcription downloads** (Tiny ~80 MB, Base ~150 MB) come
  from Hugging Face and are cached per browser; the Models page shows
  which models a visitor already has.
- **Updates** - rebuild and redeploy `out/`; returning users keep
  their data because the storage keys (`openstt-store-v1`,
  `open-stt-db`) are stable across releases.
