# Grace SRK Builders & Developers — Production Full-Stack Platform

Full-stack real estate, plotted land inventory, interactive 2D/3D GIS explorer, and Admin Operations Console built with **React 19**, **Vite**, **TypeScript**, **Tailwind CSS v4**, **CesiumJS**, **MapLibre GL**, **Express 5**, **Mongoose**, and **Cloudinary**.

---

## 1. Architecture Overview

- **Public Website (`/`, `/properties`, `/properties/:slug`, `/about`, `/contact`, `/join`, `/land-development`, `/gallery`)**
  - Dynamic live data via `GET /api/public/bootstrap`, `GET /api/properties/:slug`, and lazy GIS layout loading (`GET /api/properties/:slug/gis`).
  - Preserves the Grace SRK Royal Blue (`#1264A0`), Deep Blue (`#164B78`), Cyan (`#20B7D5`), and Green (`#A6CA45`) palette, typography (`Playfair Display`, `Noto Sans Telugu`, `Manrope`), bilingual Hero toggle, and GSAP animations.
  - Lead capture routes (`POST /api/enquiries` and `POST /api/site-visits`) backed by rate limiting and MongoDB persistence.
- **2D & 3D GIS Plot Explorer**
  - Dual synchronized 2D (`MapLibreMap`) and 3D (`CesiumGlobe`) views plus Home 3D Corridor Explorer (`CorridorCesiumGlobe`).
  - Persists plot polygons, GeoJSON boundaries, anchor coordinates, status synchronization, and optional plot photography in MongoDB Atlas.
- **Admin Dashboard (`/admin/login`, `/admin/*`)**
  - JWT stored in `HttpOnly` cookies (`grace_admin_token`, HTTPS `Secure`, `SameSite=Lax`), `bcryptjs` hashing (12 rounds), login rate limiting, MongoDB TTL token revocation on logout (`RevokedTokens`), role-based access (`Super Admin`, `Admin`, `Editor`), and full audit trail (`ActivityLogs`).
- **Serverless API Entry Point (`api/index.ts` + `server/app.ts`)**
  - Unified Express application exported cleanly without `app.listen()` for Vercel Node.js Functions (Fluid Compute), paired with cached serverless MongoDB Atlas connection pooling (`server/config/db.ts`) and Vercel rewrites protecting `/api/*` from SPA fallback routing.
- **Cloud Media Storage (`server/utils/cloudinary.ts`)**
  - Direct server-side uploads through `multer` memory storage -> `sharp` magic-byte validation & WebP optimization -> `cloudinary` v2 SDK CDN (`secure_url`, `public_id`, responsive transformations), reference-checked deletion (`Property`, `Plot`, `WebsiteSettings`, `Testimonial`), and safe cleanup on replacement/failure.

---

## 2. MongoDB Collections

1. `AdminUsers`
2. `Properties`
3. `Plots`
4. `Enquiries`
5. `SiteVisitRequests`
6. `Testimonials`
7. `WebsiteSettings`
8. `Media`
9. `ActivityLogs`
10. `RevokedTokens` (TTL session invalidation store)

---

## 3. Environment Variables (`.env.example`)

Copy `.env.example` to `.env` for local development. **Never commit `.env`, `atlas-credentials.env`, or any secrets.** Never expose private keys with `VITE_`.

| Variable | Scope | Description |
|---|---|---|
| `MONGODB_URI` | Server | MongoDB Atlas SRV connection string including `/grace_srk_db` |
| `JWT_SECRET` | Server | Cryptographically random 64+ char secret (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | Server | Admin session lifetime (e.g., `8h`) |
| `COOKIE_SECURE` | Server | `true` in production HTTPS; `false` only for plain HTTP local testing |
| `NODE_ENV` | Server | `production` on Vercel; `development` locally |
| `CLIENT_URL` | Server | Deployed production URL (`https://your-domain.com` / `https://your-app.vercel.app`) |
| `CORS_ORIGIN` | Server | Optional comma-separated additional allowed origins |
| `MEDIA_STORAGE_PROVIDER` | Server | `cloudinary` for production/Vercel; `local` optional for local disk dev |
| `UPLOAD_MAX_MB` | Server | Max upload size in MB (`4` max per request on Vercel Functions) |
| `CLOUDINARY_CLOUD_NAME` | Server | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Server | Cloudinary API key (backend only) |
| `CLOUDINARY_API_SECRET` | Server | Cloudinary API secret (backend only) |
| `ADMIN_SEED_NAME` | Seed | Initial Super Admin display name |
| `ADMIN_EMAIL` | Seed | Initial Super Admin login email (used by `npm run seed`) |
| `INITIAL_ADMIN_PASSWORD` | Seed | Initial Super Admin password (min 8 chars; change after first login) |
| `VITE_API_BASE_URL` | Client | Leave empty on unified Vercel deployment (defaults to same-origin `/api`) |
| `VITE_MAPTILER_API_KEY` | Client | Optional public MapTiler key (defaults to Esri/OSM public tiles if blank) |
| `VITE_CESIUM_ION_TOKEN` | Client | Optional public Cesium Ion token |
| `VITE_SATELLITE_TILE_URL` | Client | Optional custom satellite XYZ tile template |
| `VITE_STREETS_TILE_URL` | Client | Optional custom street XYZ tile template |

---

## 4. Setup & Running Locally

```bash
npm install
cp .env.example .env
# Edit .env with your MongoDB Atlas URI, strong JWT_SECRET, Cloudinary keys, and seed admin credentials
npm run seed    # Safe idempotent initial bootstrap (never overwrites existing data)
npm run dev     # Runs Express API on 127.0.0.1:5000 + Vite SPA on localhost:5173
```

Verify full builds cleanly:

```bash
npm run build   # Runs client tsc -b, server tsc -p tsconfig.server.json, and Vite bundle
npm start       # Runs unified local production Express server serving dist/ + /api
```

---

## 5. Production Deployment Guide

### MongoDB Atlas
1. Create or open your Atlas cluster and ensure database name `/grace_srk_db` is included in `MONGODB_URI`.
2. In **Network Access**, allow Vercel serverless egress (`0.0.0.0/0`) or configure Atlas VPC peering.
3. Verify `AdminUsers`, `Properties`, `Plots`, `WebsiteSettings`, and `Media` exist cleanly before cutover.

### Cloudinary
1. Copy **Cloud Name**, **API Key**, and **API Secret** from Cloudinary Console.
2. Add them to Vercel **Environment Variables** (`Server` only, never `VITE_*`) with `MEDIA_STORAGE_PROVIDER=cloudinary` and `UPLOAD_MAX_MB=4`.

### Vercel Hosting
1. Import your GitHub repository into Vercel (`Framework Preset: Vite`, Root Directory `.`).
2. Add all production & preview Environment Variables from `.env.example`.
3. `vercel.json` builds frontend assets into `dist/`, deploys `api/index.ts` as a unified Node.js Function (Fluid Compute), and routes `/api/*` cleanly before the SPA `/index.html` fallback.
