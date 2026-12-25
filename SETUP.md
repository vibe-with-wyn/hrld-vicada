# Setup and deployment

Local development instructions and Vercel configuration for the HRLD VICADA portfolio and Artist Portal.

## Running locally

```bash
npm install
npm run dev
```

For local Artist Portal testing, open `http://localhost:5173/portal` and sign in with `hrld-dev` unless `PORTAL_PASSWORD` is overridden in your environment. Local uploads save under `public/uploads/` and publishing writes directly to `src/data/portfolio.json`.

- `npm run dev` starts Vite with the local portal API middleware
- `npm test` runs Vitest and React Testing Library checks
- `npm run build` builds `dist/` and stamps `dist/sw.js` with a fresh build ID so returning browsers clear older caches automatically

## Vercel environment variables

Set these in Vercel under Settings > Environment Variables for live `/portal` authentication, Blob media uploads, and GitHub commits:

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `PORTAL_PASSWORD` | Yes | Password for `/portal` |
| `PORTAL_SECRET` | Yes | Random secret for signing session cookies |
| `BLOB_READ_WRITE_TOKEN` | Yes | Public Vercel Blob store token |
| `GITHUB_TOKEN` | Yes | Fine-grained GitHub token with read/write Contents access |
| `GITHUB_REPO` | Yes | `vibe-with-wyn/hrld-vicada` |
| `GITHUB_BRANCH` | Optional | Commit target branch (defaults to `main`) |
