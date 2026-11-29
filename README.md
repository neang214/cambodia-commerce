# Cambodia Commerce

Local price comparison, nearby shop discovery, and real-time buyer–merchant chat for Cambodia (dual-currency `USD` / `KHR`, `EN` / `KM` / `ZH` localization, PostGIS geospatial search).

## Workspace layout

```
server/               Express 5 + TypeScript + Prisma 6 + PostgreSQL 16/PostGIS + Socket.IO API
web/                  React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + TanStack Query frontend
docker-compose.yml    PostgreSQL 16 + PostGIS (and optional Redis under --profile scale)
.github/workflows/    CI: lint, format check, typecheck, unit/integration/UI tests, and build
```

## Quick start

1. Start PostgreSQL + PostGIS:

   ```bash
   docker compose up -d
   # Optional: also start Redis to test multi-instance rate limits and Socket.IO fan-out
   docker compose --profile scale up -d
   ```

2. Run the API (`server/`):

   ```bash
   cd server
   npm install
   cp .env.example .env    # set JWT_ACCESS_SECRET, OTP_SECRET, ADMIN_PHONE, ADMIN_PASSWORD
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev             # http://localhost:4000/health
   ```

3. Run the web app (`web/`):

   ```bash
   cd web
   npm install
   npm run dev             # http://localhost:5173
   ```

## Quality & tests

| Command | `server/` | `web/` |
|---|---|---|
| Lint | `npm run lint` | `npm run lint` |
| Format check / fix | `npm run format:check` / `npm run format` | `npm run format:check` / `npm run format` |
| Typecheck | `npm run typecheck` | `npm run typecheck` |
| Unit / UI tests | `npm run test:unit` | `npm test` |
| Integration tests | `npm run test:setup && npm test` (requires PostGIS) | — |
| Production build | `npm run build` | `npm run build` |

## Security & scaling notes

- **Auth**: Access (15m) and single-use rotating refresh tokens (30d) are persisted in `localStorage` with cross-tab `storage` sync and `navigator.locks` rotation (plus an optional `httpOnly` cookie for same-origin deployments). `REQUIRE_OTP` defaults to `false` for frictionless testing; set `REQUIRE_OTP=true` and `OTP_WEBHOOK_URL` before launching to real public users.
- **CORS**: `CORS_ORIGINS` supports comma-separated exact origins and subdomain wildcards (e.g. `https://*.vercel.app`); bare `*` is ignored for credentialed requests.
- **Horizontal scaling**: Set `REDIS_URL` to share Express rate limits, chat/socket throttles, and Socket.IO pub/sub across API instances. Background jobs coordinate via PostgreSQL transaction advisory locks (`pg_try_advisory_xact_lock`).
- **Media storage**: Configure `CLOUDINARY_*` in production so uploads do not depend on local disk. Private verification and chat files use authenticated Cloudinary delivery.
- **Deployment**: A multi-stage production container is included at `server/Dockerfile`.

See [server/README.md](server/README.md), [server/API.md](server/API.md), and [web/README.md](web/README.md) for details.
