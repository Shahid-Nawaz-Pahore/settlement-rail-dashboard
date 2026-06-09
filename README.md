# settlement-rail-dashboard

Operator dashboard for the **[USDC settlement rail](https://github.com/Shahid-Nawaz-Pahore/usdc-settlement-rail-api)** — React + Tailwind.

Submit settlement instructions, watch them flow `RECEIVED → FINAL` with live confirmation counts, see the ledger balance, run reconciliation, and open a per-settlement audit-trail timeline. It reads the backend's public API and live-polls every 4s.

## Run locally

```bash
npm install
npm start            # http://localhost:3001
```

In dev it proxies API calls to a backend on `http://localhost:3000` (CRA `proxy`), so there's no CORS. Run the backend repo alongside it.

## Configuration

| Variable | Purpose |
| --- | --- |
| `REACT_APP_API_URL` | Backend API origin. Unset in dev (uses the proxy); set for production builds — see `.env.production`. |
| `REACT_APP_EXPLORER_BASE_URL` | Block-explorer base for tx/address links (default Ethereum Sepolia). |
| `PORT` | Dev-server port (default 3001). |

The production build (`.env.production`) targets the deployed backend:
`https://usdc-settlement-rail-api.vercel.app`.

## Deploy

Static build — any static host (Vercel, Netlify, Cloudflare Pages):

```bash
npm run build        # outputs ./build
```

> **CORS:** the backend must allow this dashboard's deployed origin. Add the
> dashboard URL to the backend's `ALLOWED_ORIGIN` env (comma-separated), e.g.
> `https://settlement-rail-dashboard.vercel.app`.

## Stack

Create React App · Tailwind CSS (compiled via the Tailwind CLI, see `npm run tw`) · ethers v6 (client-side address checksum) · fetch-based API client.

## Features

- KPI strip: available / operator balance / in-flight / reconciliation
- Submit form with live EIP-55 checksum validation
- Live settlements table (responsive: table on desktop, cards on mobile)
- Click a row → detail drawer with the full status-transition timeline
- Explorer-linked tx hashes and addresses
