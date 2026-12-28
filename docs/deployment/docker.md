# Docker Deployment Guide

## Image Design

The repository ships a multi-stage `Dockerfile` built on `node:24-alpine`:

1. **`deps`**: Installs `libc6-compat` and runs `npm ci` with cached lockfile layers.
2. **`builder`**: Copies `node_modules` and source files, disables Next.js telemetry, and executes `npm run build` with `output: "standalone"`.
3. **`runner`**: Starts from a clean `node:24-alpine` layer, creates a non-root user (`nextjs`, UID `1001`, group `nodejs`, GID `1001`), copies only `.next/standalone`, `.next/static`, and `public/`, exposes port `3000`, and defines a built-in Node `fetch` `HEALTHCHECK` against `/api/health`.

## Secret Isolation in Images

`.dockerignore` explicitly excludes `.env` and `.env.*` so environment credentials can never be baked into image layers. Runtime secrets are injected only when starting the container (via `.env.local` locally in `compose.yaml` or via platform secret managers in production).

## Build and Run Locally

Build the standalone production image directly:

```bash
docker build -t dapper-drop:local .
```

Run with Docker Compose (reads `.env.local` if present; falls back cleanly to defaults if absent):

```bash
docker compose up --build
```

Verify container health:

```bash
docker compose ps
curl http://localhost:3000/api/health
```

Stop and clean up local containers:

```bash
docker compose down
```
