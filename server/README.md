# API server

Node 20+, Express 5, TypeScript, Prisma 6, PostgreSQL 16 + PostGIS, Socket.IO.

## Run it

Start the database from the project root (`docker compose up -d`), then in `server/`:

    npm install
    cp .env.example .env      # set the two secrets, ADMIN_PHONE and ADMIN_PASSWORD
    npm run db:generate
    npm run db:migrate
    npm run db:seed           # admin account plus placeholder demo data
    npm run dev               # http://localhost:4000/health

In development, verification codes are printed in the server console.

## Test it

    npm run test:setup        # creates and migrates the test database
    npm test                  # wipes TEST_DATABASE_URL every run

## Layout

    src/config        environment checks
    src/lib           database, permissions, money, geography, tokens, delivery
    src/middleware    sign-in, errors, rate limits
    src/modules       one file per feature (routes and their logic)
    src/realtime      Socket.IO events
    src/jobs          promotions, push, exchange-rate sync, daily stats, cleanup

All endpoints are listed in `API.md`.

## Notes for the React app

- Send `X-Client: web` and `credentials: 'include'` on `/auth/*` routes. Access tokens (15 minutes)
  stay in memory only, while refresh tokens are stored in an `httpOnly` cookie (`cc_rt`) scoped to
  `/api/v1/auth`. Refresh tokens are single use: send only one refresh request at a time, because
  reusing an old token signs the user out everywhere.
- Upload files first (`POST /media`, multipart field `file`, plus `visibility`
  of `PUBLIC` or `PRIVATE`), then send the returned id.
- Private files need `GET /media/:id/url`, which returns a 5-minute link.
- Send an `x-session-id` header (random, 8-64 characters) so guest views are counted correctly.
- Pass the `searchId` from search results to `GET /listings/:id?source=SEARCH&searchId=...`.

### Chat sockets

    const socket = io(API_URL, { auth: { token: accessToken } });
    socket.emit('message:send',
      { roomId, clientMessageId: crypto.randomUUID(), type: 'TEXT', body: 'Hello' },
      (reply) => { /* { ok, data } or { ok: false, error } */ });

Send: `message:send`, `message:edit`, `message:delete`, `message:read`,
`message:delivered`, `reaction:set`, `reaction:remove`, `typing`.
Receive: `message:new`, `message:updated`, `message:read`,
`message:delivered`, `room:updated`, `typing`, `notification:new`.

The server disconnects the socket when the access token expires. Refresh, then
set the new token and call `socket.connect()`.

## Before production

- Set `OTP_WEBHOOK_URL` to a service that sends SMS or email, and
  `PUSH_WEBHOOK_URL` to one that calls FCM or APNs. Neither provider is built in.
- Sign-in with Telegram, Google, Facebook and Apple is not built.
- Configure `CLOUDINARY_*` for persistent media storage (local disk uploads are ephemeral on most
  hosts). Photos are stored as sent, including any location metadata, so strip it first.
- Set `REDIS_URL` when running more than one server instance: Express rate limits, chat/socket
  throttles, and Socket.IO fan-out all switch to Redis automatically. Background jobs use
  PostgreSQL transaction advisory locks so only one instance executes each run.
- Set `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true` if the web app and API are hosted on
  different sites.
- Rate limits are per IP address. Mobile carriers share addresses, so tune
  `src/middleware/limits.ts`, and set `TRUST_PROXY` behind a proxy.
- Search computes offers for every matching product. Cache this or add a search
  index once the catalog is large.
- Replace the demo zones with the official gazetteer (`POST /admin/zones`) and
  keep the exchange rate current (`POST /admin/exchange-rates`).
