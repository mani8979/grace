# Grace SRK Builders & Developers — Final Production Readiness Audit Report

**Audit Date:** December 17, 2026  
**Target Repository:** `d:\Grace` (`origin`: `https://github.com/mani8979/grace.git`)  
**Local Runtime Tested:** Built Vite 6 + React 19 (`dist/`) served by Express 5 (`server/index.ts` / `server/app.ts` + `api/index.ts`) against live MongoDB Atlas (`grace_srk_db`) and live Cloudinary CDN  
**Browser Engine Verified:** Headless Google Chrome `159.0.8154.58` via Chrome DevTools Protocol (CDP)

---

## 1. Passed Checks

### Build, Bundling & Vercel Configuration
- **Production TypeScript & Vite Build (`npm --prefix d:\Grace run build`):** Passed cleanly (`0` errors, `11.27s`), compiling both client (`tsc -b`, `vite build`) and server (`tsc -p tsconfig.server.json`).
- **Vercel Serverless Routing & Rewrites (`vercel.json` + `api/index.ts`):**
  - Emulated `GET /api/index?__vercel_api_path=public/bootstrap` returned **`200 OK`** with `Content-Encoding: br`.
  - Updated SPA fallback rewrite in `vercel.json` so `/assets/*`, `/cesium/*`, `/images/*`, `/brand/*`, `/models/*`, `/gis/*`, `/favicon.png`, and `/robots.txt` are excluded from rewriting to `/index.html`, preventing HTML MIME mismatches on missing static asset paths.
- **Asset Exclusion Hygiene (`.vercelignore` + `vercel.json` `excludeFiles`):** Excludes archives (`*.zip`), PDFs, logs, `demo/`, `3dtrans/`, `uploads/`, `server/backups/`, `.env*`, `atlas-credentials.env`, and unreferenced root image dumps without altering local files.
- **Frontend Bundle Secret Scan (`dist/assets/*.js`, `dist/index.html`):** Zero occurrences of `mongodb+srv`, `CLOUDINARY_API_SECRET`, `JWT_SECRET`, `INITIAL_ADMIN_PASSWORD`, or legacy `gracesrk.local` strings.

### MongoDB Atlas
- **Live Connectivity & Connection Pooling (`server/config/db.ts`):** Connected to `grace_srk_db` using serverless-safe global connection reuse (`maxPoolSize: 10`, `minPoolSize: 0`, `maxIdleTimeMS: 30000`, `autoIndex: !env.isProd`).
- **Collections & Index Execution Plans (Read-Only `.explain('executionStats')`):**
  - `Properties`: compound index `isPublished_1_isArchived_1_featured_-1_createdAt_1` -> `FETCH`, `totalDocsExamined: 3`, `nReturned: 3`, **`0 ms`**.
  - `Plots` (active 20-plot property `6b1e2faefe2d80b5fa785f8a`): compound index `propertyId_1_isArchived_1_plotNumber_1` -> `FETCH`, `totalKeysExamined: 20`, `totalDocsExamined: 20`, `nReturned: 20`, **`0 ms`**.
  - `ActivityLogs`: `createdAt_-1` + TTL `expiresAt_1` -> `LIMIT`, `totalKeysExamined: 40`, `totalDocsExamined: 40`, `nReturned: 40`, **`0 ms`**.
- **Clean Post-Test Data Integrity:** Verified exact post-cleanup counts (`Properties: 3`, `Plots: 20`, `Media: 11`, `WebsiteSettings: 1`, `AdminUsers: 1`, `Enquiries: 0`, `SiteVisitRequests: 0`, `Testimonials: 0`).

### Cloudinary & Media Delivery
- **Production Asset URLs:** All 11 `Media` Library documents (`grace-srk/<category>/<stem>`), all 3 `Properties`, and `WebsiteSettings` reference verified Cloudinary HTTPS URLs (`storageProvider: 'cloudinary'`), delivering HTTP `200 OK`, `image/avif`, and `Cache-Control: public, no-transform, immutable, max-age=2592000`.
- **CDN Failure Fallback (`ResponsivePicture.tsx` + `responsiveImage.ts`):** Tested by blocking `*res.cloudinary.com*` at the Chrome network layer; `/about` (`3` images) and `/properties` (`18` images) cleanly fell back on `error` to local pre-built responsive `/images/responsive/*.avif` assets with **`0` broken images**.
- **Media Upload, Replace & Delete:** Verified `POST /api/admin/media/upload`, `POST /api/admin/media/:id/replace` (new WebP uploaded `200 OK`, dimensions updated cleanly, replaced asset destroyed on Cloudinary), and `DELETE /api/admin/media/:id`.

### Security & Authentication
- **Enforced Content Security Policy (`Content-Security-Policy`):** Enforced across both Express/Helmet ([app.ts](file:///d:/Grace/server/app.ts)) and static routes ([vercel.json](file:///d:/Grace/vercel.json)) covering Cesium (`'unsafe-eval'`, `'wasm-unsafe-eval'`, `blob:`, `*.cesium.com`), MapLibre, ArcGIS/OSM tiles, Cloudinary, Google Fonts, and Google Maps embeds (omitting `'unsafe-inline'` in `script-src`). Measured **`0` CSP violations** across all public routes, 2D MapLibre, 3D Cesium (`VenturePlotExplorer` & Home 3D Earth), and Admin views.
- **CORS Restrictions:** Untrusted `Origin: https://malicious-attacker.example.com` rejected with **`403`** under `NODE_ENV=production`; same-host origin allowed with **`200`**.
- **Authentication, HttpOnly Cookies & Revocation:** Unauthenticated `/api/admin/*` routes rejected with **`401`**; `grace_admin_token` inaccessible via `document.cookie` (`cookieExposedAfterLogin: false`); logout revokes `jti` (`GET /api/admin/auth/me` returns **`401`** immediately).
- **RBAC Permissions & PasswordHash Protection:**
  - `GET /api/admin/users` confirmed free of `passwordHash` (`select: false` in `AdminUser` schema).
  - Temporary `Editor` user test confirmed `200` on `/api/admin/dashboard` and **`403 Forbidden`** on `/api/admin/users` (`GET`/`POST`) and `DELETE /api/admin/properties/:id`; deactivating the user immediately returned **`403`** on login.
- **Upstash Redis Rate-Limit Store Verification:** Confirmed via mocked Upstash REST `/pipeline` execution that `loginRateLimiter` dispatches `INCR`, `PTTL`, and `PEXPIRE` (`900000 ms`) cleanly when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are supplied, falling safe to MemoryStore when unconfigured.
- **Safe Production Error Handling:** Updated `attachUnifiedErrorHandler` ([app.ts](file:///d:/Grace/server/app.ts#L168-L176)) so unhandled `>= 500` errors return `'Internal server error.'` in `NODE_ENV=production` without leaking internal exception messages.
- **HTTP Security Headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`, and `Strict-Transport-Security` (`vercel.json`).

### Complete Functional Regression
- Every public route (`/`, `/projects`, `/properties`, `/properties/:slug`, `/about`, `/contact`, `/join`, `/gallery`, `/land-development`) loaded with `0` console errors, `0` failed API calls, and `0` broken images.
- All 12 Admin routes (`/admin/dashboard`, `/admin/properties`, `/admin/properties/new`, `/admin/properties/:id/edit`, `/admin/properties/:id/plots`, `/admin/enquiries`, `/admin/site-visits`, `/admin/testimonials`, `/admin/content`, `/admin/media`, `/admin/users`, `/admin/settings`) loaded live Atlas data with `0` console/image errors.
- Verified end-to-end (with complete cleanup):
  - **Testimonials CRUD:** Create -> public `/api/public/bootstrap` visibility -> Update (`isActive: false`) -> Delete.
  - **Website Content CMS:** `GET /api/admin/settings` -> `PUT` update -> exact original restoration.
  - **Properties & Plots:** Property Create -> `POST /api/admin/properties/:id/duplicate` -> Plot Bulk Import from raw CSV string (`csvText`) -> Plot Update -> Bulk Delete -> Permanent Delete.
  - **Forms & CSV Export:** Contact form (`POST /api/enquiries`), Join Network form (`formType: 'join-network'`), Site Visit form (`POST /api/site-visits`), and streaming CSV export (`GET /api/admin/enquiries/export.csv`).
  - **2D MapLibre & 3D Cesium GIS:** Explorer launch, 2D MapLibre canvas (`1905×575`), and `"3D"` switcher (`12 ms` interaction paint, 3D Cesium WebGL canvas active).

---

## 2. Failed Checks

- **Live Deployed Vercel Website, Deployment Logs, Custom Domain DNS/HTTPS & Live Lighthouse Verification:** **Not Executable / Failed Environmental Precondition.**
  - Checked authenticated Vercel account (`mani8979`, team `team_YvNDpnAIqSAImCUaPMtZMS8D`) via Vercel MCP (`get_auth_user`, `list_projects`) and workspace filesystem (`d:\Grace\.vercel`, `where.exe vercel`): **only an unrelated earlier prototype project (`demo`, repo `mani8979/demo`) exists on Vercel**; `https://github.com/mani8979/grace.git` has not been imported or deployed to Vercel, and `.vercel/` does not exist locally.
  - Google Lighthouse CLI is not installed locally (`npm list -g --depth=0`), and no live deployed HTTPS Grace SRK URL exists yet to run Lighthouse or inspect Vercel production runtime logs against. **No Lighthouse scores or live deployment logs were fabricated.**

---

## 3. Remaining Issues

1. **Vercel Project Import & Initial Deployment Pending:** Push the verified local repository changes to `origin/main`, connect `mani8979/grace` to Vercel, configure production environment variables, and verify live production logs and custom domain TLS.
2. **Distributed Rate-Limit Backend Unconfigured Locally / Pre-Deploy:** `.env` currently does not define `UPSTASH_REDIS_REST_URL` or `UPSTASH_REDIS_REST_TOKEN`, so `express-rate-limit` falls back to in-memory storage until Upstash credentials are provided in Vercel.
3. **Real Physical Mobile Device Testing Pending:** Mobile checks were performed under Chrome `159` CDP (`360×800`, `390×844` with `4×` CPU throttling, `414×896`, `768×1024`) rather than physical iOS Safari / Android Chrome hardware.

---

## 4. Security Vulnerabilities & Credential Hygiene Findings

1. **High — Legacy Seeded Administrator Email Domain Still Active in Atlas/`.env` (`emailUsesLegacyLocalDomain: true`):**
   - Although the current Atlas administrator password satisfies length/complexity rules (18 characters, mixed case and numeric, non-placeholder) and `.env` has never been tracked in Git, `.env` `ADMIN_EMAIL` still uses the legacy `.local` seed email format that appeared in earlier pre-remediation UI placeholder text (`AdminLoginPage.tsx`) and audit documentation.
   - **Action Required Before Go-Live:** Rotate both the administrator email (via Atlas `AdminUsers` to your official corporate domain email) and administrator password (via Admin Console -> Settings -> Change Password), and generate a fresh 64+ character `JWT_SECRET` in Vercel Environment Variables (`NODE_ENV=production`, `COOKIE_SECURE=true`).
2. **Medium — Unconfigured Upstash Redis Credentials in `.env`:** Without `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel Serverless, brute-force `loginRateLimiter` (`12 / 15 min`) and `publicFormRateLimiter` (`25 / 15 min`) remain scoped per warm lambda instance rather than globally shared.
3. **Resolved — Previously Fixed Security Items Verified Clean:** Enforced `Content-Security-Policy` active with `0` violations; CORS blocks untrusted origins (`403`); `HttpOnly` auth cookie verified; logout token revocation verified (`401`); RBAC verified for `Editor` vs `Super Admin`; `passwordHash` omitted from user listings; 500 errors masked in production mode; login email placeholder scrubbed.

---

## 5. Performance Measurements (Post-Final-Edit, Headless Chrome `159` CDP)

| Metric / Asset | Target | Measured Desktop (`1920×1080`) | Measured Mobile `4×` CPU (`390×844`) |
|---|---|---|---|
| **Entry JS Bundle (`index-*.js`)** | Minimized | **31.18 kB** (`9.18 kB` gzip) | Same (`< 10 kB` gzip) |
| **Main CSS (`index-*.css`)** | Minimized | **121.25 kB** (`20.77 kB` gzip) | Same |
| **Lazy GIS Chunks (`HomeEarth` / `MapLibre` / `Cesium`)** | Non-blocking | `28.16 kB` / `1.49 MB` / `4.27 MB` (excluded from `modulepreload`) | Same |
| **Home `/` FCP / LCP / CLS / TTFB** | `<=1.8s` / `<=2.5s` / `<=0.1` | `532 ms` / **`916 ms`** / `0.0062` / `7 ms` | `148 ms` / **`300 ms`** / `0.0000` / `2 ms` |
| **Inner Public Routes FCP / LCP / CLS** | `<=1.8s` / `<=2.5s` / `<=0.1` | `36–132 ms` / **`52–1,336 ms`** / **`0.0000`** | `116–164 ms` / **`116–272 ms`** / **`0.0000`** |
| **Home Scroll Performance** | Smooth | `35.2 FPS` (`p95: 66.6 ms`, ANGLE SwiftShader WebGL) | **`96.0 FPS`** (`p95: 24.9 ms`) |
| **3D Mode Switch Interaction (INP proxy)** | `<= 200 ms` | **`12 ms`** | Verified interactive |
| **Horizontal Overflow (`360`–`1920 px`)** | `0 px` | **`0 px`** (`1366×768`, `1920×1080`) | **`0 px`** (`360×800`, `390×844`, `414×896`, `768×1024`) |
| **JS Heap Usage Across Navigation** | Stable | `21.2–39.3 MB` public / `32.7–56.2 MB` admin | `42.9–49.6 MB` public |
| **Admin `/api/admin/auth/me` Latency** | Low RTT | `130–249 ms` (parallelized `Promise.all`) | Same backend API |

*Note on Google Lighthouse:* Direct Lighthouse measurements are unavailable in this local un-deployed environment (`lighthouse` not installed globally and no live HTTPS Vercel deployment exists for `mani8979/grace`).

---

## 6. Production Configuration Requirements (Vercel Environment Variables)

Configure the following in **Vercel -> Project Settings -> Environment Variables** before deploying `mani8979/grace`:

| Variable | Requirement & Production Guidance |
|---|---|
| `NODE_ENV` | `production` |
| `COOKIE_SECURE` | `true` |
| `MONGODB_URI` | Production MongoDB Atlas SRV connection string targeting `/grace_srk_db` |
| `JWT_SECRET` | Fresh 64+ character cryptographically random secret |
| `JWT_EXPIRES_IN` | `8h` |
| `CLIENT_URL` | Exact deployed HTTPS production URL (e.g. `https://www.gracesrk.com` / Vercel domain) |
| `CORS_ORIGIN` | Comma-separated allowed origins (production domain + optional Vercel preview domains) |
| `MEDIA_STORAGE_PROVIDER` | `cloudinary` |
| `UPLOAD_MAX_MB` | `4` (matches Vercel Serverless body limits) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Production Cloudinary backend-only credentials |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | **Recommended:** Enables cross-lambda shared rate limiting |
| `VITE_MAPTILER_API_KEY` / `VITE_CESIUM_ION_TOKEN` | Optional commercial map/terrain upgrades (defaults work without keys) |

**Atlas & Pre-Launch Action Items:**
1. Rotate the legacy seeded admin email and password (`ADMIN_EMAIL` + live `AdminUsers` record) before go-live.
2. Run Vercel deployment from `mani8979/grace`, confirm HTTPS + custom domain SSL provisioning, and run Google Lighthouse on desktop & mobile against the live HTTPS URL.
3. Verify `Upstash` hit counts trigger `429` cleanly on >12 failed login attempts across requests.

---

## 7. Exact Files Changed

### Changes Added During This Final Production Readiness Audit
- [src/components/ResponsivePicture.tsx](file:///d:/Grace/src/components/ResponsivePicture.tsx) — Added Cloudinary `onError` state fallback switching failed CDN images seamlessly to preserved local responsive assets.
- [src/utils/responsiveImage.ts](file:///d:/Grace/src/utils/responsiveImage.ts) — Added `resolveCloudinaryLocalFallback` stem lookup for zero-broken-image CDN failure resilience + Cloudinary `fallbackSrc` transform.
- [server/app.ts](file:///d:/Grace/server/app.ts) — Enforced `Content-Security-Policy` (upgraded from `reportOnly: true` after 0-violation confirmation across all GIS/public/admin routes) and sanitized unhandled `>= 500` error responses in `NODE_ENV=production`.
- [vercel.json](file:///d:/Grace/vercel.json) — Switched `Content-Security-Policy-Report-Only` to enforced `Content-Security-Policy`, tightened SPA rewrite exclusion regex for static asset directories (`/assets/`, `/cesium/`, `/images/`, `/brand/`, `/models/`, `/gis/`), HSTS header, and `server/backups/**` bundle exclusion.

### Companion Production & Remediation Changes Present in Workspace Working Tree
- [src/pages/HomePage.tsx](file:///d:/Grace/src/pages/HomePage.tsx), [src/index.css](file:///d:/Grace/src/index.css), [src/pages/admin/AdminLoginPage.tsx](file:///d:/Grace/src/pages/admin/AdminLoginPage.tsx), [src/components/ProjectCard.tsx](file:///d:/Grace/src/components/ProjectCard.tsx), [src/pages/PropertiesPage.tsx](file:///d:/Grace/src/pages/PropertiesPage.tsx), [src/components/home/PropertyPortfolioGallery.tsx](file:///d:/Grace/src/components/home/PropertyPortfolioGallery.tsx), [index.html](file:///d:/Grace/index.html)
- [server/middleware/auth.ts](file:///d:/Grace/server/middleware/auth.ts), [server/utils/cloudinary.ts](file:///d:/Grace/server/utils/cloudinary.ts), [server/scripts/migrateMediaToCloudinary.ts](file:///d:/Grace/server/scripts/migrateMediaToCloudinary.ts)
- [.vercelignore](file:///d:/Grace/.vercelignore), [.gitignore](file:///d:/Grace/.gitignore), [.env.example](file:///d:/Grace/.env.example)

---

## 8. Deployment Readiness Status

**Status: CODEBASE READY — DEPLOYMENT PENDING CREDENTIAL ROTATION & VERCEL PROJECT LINKING**

All codebase, build, MongoDB Atlas, Cloudinary CDN + fallback, enforced CSP, CORS, HttpOnly/RBAC security, and full end-to-end functional regression checks **pass locally against production Atlas and Cloudinary** with zero console errors, zero broken images, and zero CSP violations.

Before public production launch, only external operational actions remain:
1. Commit and push the verified workspace changes (`git push origin main`).
2. Import `mani8979/grace` into Vercel, set all production environment variables (fresh `JWT_SECRET`, `COOKIE_SECURE=true`, `UPSTASH_REDIS_REST_*`, `CLIENT_URL`), and verify custom domain HTTPS + Vercel runtime logs.
3. Rotate the legacy `.local` Super Admin email & password in Atlas.
4. Run Google Lighthouse against the live HTTPS Vercel URL and verify real mobile hardware rendering.
