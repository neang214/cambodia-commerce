# Web App

React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + Socket.IO Client.

## Run it

Start the API server (`server/` on port `4000`), then in `web/`:

```bash
npm install
npm run dev       # http://localhost:5173
```

In development, Vite proxies `/api`, `/uploads`, `/health`, and `/socket.io` to `http://localhost:4000`.
For production builds targeting a separate API host, set `VITE_API_BASE_URL` and `VITE_SOCKET_URL` in `.env`.

## Structure

- `src/lib/api.ts` — Typed HTTP client with in-memory access token, single-flight refresh token rotation, and guest `x-session-id`
- `src/lib/socket.ts` — Socket.IO client wired to the access token
- `src/lib/format.ts` — Dual-currency (`USD` / `KHR`) and distance formatting
- `src/lib/i18n.ts` — `EN` / `KM` / `ZH` UI strings
- `src/context/AuthContext.tsx` — Auth state, currency, and language preferences
- `src/pages/` — Search/Home, Product price comparison, Nearby shops, Branch detail, Realtime Chat, Merchant dashboard, Auth
