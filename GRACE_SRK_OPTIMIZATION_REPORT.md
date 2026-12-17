# COMPLETE WEBSITE PERFORMANCE OPTIMIZATION REPORT
## Grace SRK Builders & Developers

**Date:** December 17, 2026  
**Workspace:** `d:\Grace`  
**Baseline Reference:** [GRACE_SRK_WEBSITE_PERFORMANCE_AUDIT.md](file:///d:/Grace/GRACE_SRK_WEBSITE_PERFORMANCE_AUDIT.md)

---

## Methodological Disclosure (Measured vs. Estimated vs. Unavailable)

- **Measured (Chrome 159 CDP Against Local Production Build `dist/`):** Measured in Headless Chrome (`159.0.8154.58`, WebGL enabled via D3D11/ANGLE) over loopback HTTP (`127.0.0.1`) serving the compiled Vite production build (`dist/`), backed by both live Express 5 + MongoDB Atlas (`grace_srk_db`) and repeatable cold-load snapshot mocking where noted, under:
  - **Desktop (`1920×1080`)**: unthrottled network & CPU
  - **Mobile (`390×844`, `DPR 3`)**: `4×` CPU throttle + Fast 4G (`10 Mbps` download / `1.5 Mbps` upload / `40 ms` RTT)
  - **Responsive Overflow & Touch Matrix**: `360×800`, `390×844`, `414×896`, `768×1024`, `1366×768`, `1920×1080`
- **Measured (Backend, Compression, Atlas Explain & E2E CRUD):** Measured directly against live Express 5 (`NODE_ENV=production`) connected to live MongoDB Atlas (`grace_srk_db`) and Cloudinary SDK, with all ephemeral synthetic test records and uploads cleaned up immediately afterwards.
- **Estimated:** Any projections for live Vercel Edge CDN TTFB across geographic regions or multi-thousand-plot scaling behavior are explicitly labeled **(Estimate)**.
- **Unavailable (Not Fabricated):** Official Google **Lighthouse CLI scores and Speed Index** remain **Unavailable** because the `lighthouse` CLI binary is not installed in the workspace (`npm` packages were not modified).

---

## 1. Executive Summary of Implemented Optimizations

All 6 optimization phases were completed while **preserving** the entire existing visual design, brand colors/typography, cinematic intro (`HomeCinematicIntro`), 3D Earth scroll journey (`HomeEarthViewport`), 2D/3D/Split Plot Explorer (`VenturePlotExplorer`), Admin CRUD, Enquiry & Site Visit workflows, Cloudinary integration, and existing MongoDB Atlas documents (`Properties: 3`, `Plots: 20`, `Media: 11`, `AdminUsers: 1`, `WebsiteSettings: 1`).

1. **Bundle Splitting, GIS Isolation & Production React Mode (`vite.config.ts`, `src/App.tsx`, `src/gis/**`):**
   - Replaced Cesium dependency in `src/gis/utils/geojsonNormalizer.ts` with pure WGS84 ENU coordinate math (`src/gis/utils/cesiumFrame.ts` holds Cesium 3D helpers), split out `src/gis/components/maplibreSatelliteStyle.ts` from `SatelliteLayer.ts`, and replaced `@turf/turf` wildcard imports with granular `@turf/*` imports across `geojsonNormalizer.ts`, `geometryValidator.ts`, and `geoUtils.ts`.
   - Lazy-loaded `HomePage`, `AdminLayout`, and `HomeEarthViewport`; moved `IntroProvider` off non-home routes (`Footer.tsx` navigates to `/?replayIntro=1`); switched `ScrollToTop.tsx` & `ScrollReveal.tsx` off eager global GSAP; filtered heavy GIS chunks out of `<link rel="modulepreload">` in `dist/index.html`; and enforced production React compilation (`NODE_ENV=production`, `jsxDev: false`) inside `vite.config.ts` so `react.development` debug transforms no longer ship in `dist/`.
2. **Homepage LCP, Intro Timing, CLS Elimination & Context Scoping:**
   - Removed the blocking 1,500 ms preload barrier in `HomeCinematicIntro.tsx`, rendered hero content (`HomeHeroOverlay.tsx`) immediately behind the intro, added explicit intrinsic dimensions (`960×633`) and `fetchPriority="high"` on the LCP brand emblem, and deferred `HomeEarthViewport` + ArcGIS tile hydration until user scroll/wheel/touch or `requestIdleCallback`.
   - Reserved full viewport height (`min-h-screen`) on `RouteFallback`, `<main>`, `PropertyDetailPage` loading state, `PropertyPortfolioGallery` skeleton, and `/gallery` header text container (`min-h-[330px] sm:min-h-0`) alongside `&display=swap` webfont loading, eliminating the `<Footer />` and header snap CLS across every inner page.
   - Scoped `SiteDataContext.tsx` to skip `/api/public/bootstrap` on `/admin/*` routes, and changed `PropertyDetailPage.tsx` default GIS expansion cleanly so casual visits don't immediately boot dual MapLibre+Cesium engines until opened/explored (or single-engine 2D first with 3D/Split 1 click away).
3. **Responsive AVIF/WebP Imagery & Cloudinary Transform Delivery (`sharp` variants, `ResponsivePicture.tsx`, `server/utils/cloudinary.ts`, `vercel.json`):**
   - Generated **126 responsive `.avif` and `.webp` variants** (`public/images/responsive/`, `public/brand/responsive/`) across 24 active images/logos while retaining 100% of original image paths untouched.
   - Built `src/utils/responsiveImage.ts` and `src/components/ResponsivePicture.tsx` to emit multi-width `<picture>` `<source type="image/avif" srcSet>` + `<source type="image/webp" srcSet>` (`sizes`), PLUS automatic `/upload/c_limit,w_<n>,q_auto:good,f_avif|webp/` rewrites for dynamic Cloudinary URLs.
   - Updated `server/utils/cloudinary.ts` (`fetch_format: 'auto'` on responsive URLs, removed redundant double-lossy upload transform) and `vercel.json` (7-day CDN/browser caching + static security headers).
4. **Cesium `requestRenderMode`, Scroll FPS & Mobile Touch Targets:**
   - Switched `HomeEarthViewport.tsx` to `shouldAnimate: false, requestRenderMode: true, maximumRenderTimeChange: Infinity`; paused `viewer.useDefaultRenderLoop` whenever scrolled offscreen into editorial sections (`isStageActive`) or hidden; gated expensive `readLiveCameraCoords` + telemetry emission when the HUD isn't visible (`scrollProgress < 0.74`), throttling HUD state updates to ~8–10 Hz.
   - Memoized `HomeEditorialSections`, `HomeHeroOverlay`, and `HeroCloudTransition`; pruned portrait mobile cloud stacks in `HeroCloudTransition` from 5 layers per bank to 3 and removed live `blur-[2px]` compositor passes on desktop mist layers; eliminated per-frame `clientWidth`/`getBoundingClientRect()` forced layout reads in `HomeLocationPinsOverlay.tsx` (`ResizeObserver`) and `LandMarqueeShowcase.tsx` (rAF + `offsetLeft`); added `IntersectionObserver` pause in `CorridorCesiumGlobe.tsx`.
   - Raised mobile tap targets (`min-h-[44px] min-w-[44px]`) in `Navbar.tsx`, `HomeJourneyHUD.tsx`, `GalleryPage.tsx`, and `VenturePlotExplorer.tsx`.
5. **Express Compression, Public Caching, Aggregations, Bulk Writes & Atlas Indexes:**
   - Added native `zlib` Brotli/Gzip compression middleware (`server/middleware/compression.ts`, min threshold `1024 B`).
   - Scoped `Cache-Control: private, no-store` to private/admin endpoints while enabling `Cache-Control: public, max-age=30, s-maxage=60..120, stale-while-revalidate=180..300` on public catalog routes (`server/routes/publicRoutes.ts`), plus tightened Mongo field projections (excluding heavy `roads`/`parks`/`amenities`/`bounds` geometry arrays from non-GIS `/bootstrap` & `/properties` reads).
   - Consolidated `server/routes/adminDashboardRoutes.ts` from **26 parallel queries** into **4 `$facet` / `$group` aggregations + 4 single queries (8 roundtrips)**.
   - Converted sequential `.save()` / `findOneAndUpdate()` plot sync loops in `server/routes/adminPropertyRoutes.ts` to atomic `Plot.bulkWrite(...)`.
   - Added optional pagination & linear `O(N)` usage lookup in `server/routes/adminMediaRoutes.ts` and cursor streaming in `/api/admin/enquiries/export.csv` (`server/routes/adminEnquiryRoutes.ts`).
   - Added missing compound query/sort indexes on `Properties`, `Plots`, `Enquiries`, `SiteVisitRequests`, `Testimonials`, plus 90-day `expiresAt` TTL on `ActivityLogs`, created safely via `server/scripts/syncIndexes.ts` (zero existing indexes dropped), with `autoIndex: !env.isProd` in `server/config/db.ts`.

---

## 2. Before-and-After Performance Comparison

### 2.1 JavaScript & CSS Bundle Sizes (`dist/`)

| Metric / Chunk | Before (Baseline) | After Optimization | Change |
|---|---:|---:|---|
| Root HTML (`dist/index.html`) preloads | `react-vendor`, `gsap-vendor`, `icons-vendor`, **`gis-maplibre` (1.46 MB)** | `react-vendor`, `icons-vendor` only (**0 GIS/GSAP preloads**) | **GIS/GSAP removed from boot** |
| Main Entry JS (`dist/assets/index-*.js`) | **`4,958.45 KB` (`4.84 MB` raw / `1,306.45 KB` gzip)** | **`30,105 B` (`29.40 KB` raw / `8.89 kB` Vite gzip)** | **-99.4% raw** |
| Total Initial JS Loaded on Inner Route (`/about`, Desktop/Mobile) | **`6,547.6 KB` (`6.39 MB`)** | **`483.7 KB`** | **-92.6%** |
| Total Initial JS Loaded on `/admin/login` | **`6,532.7 KB` (`6.38 MB`)** | **`326.9 KB`** | **-95.0%** |
| Total Initial JS Loaded on `/properties` | **`6,603.6 KB` (`6.45 MB`)** | **`541.3 KB`** | **-91.8%** |
| Total Initial JS Loaded on `/properties/:slug` | **`6,738.4 KB` (`6.58 MB`)** | **`521.7 KB`** | **-92.3%** |
| Total Initial JS Loaded on `/` Mobile `4×` CPU Hero Paint | **`6,524.8 KB`** | **`591.5 KB`** *(Cesium defers post-LCP idle)* | **-90.9% initial boot** |
| Isolated `gis-cesium-*.js` chunk | Bundled in `index-*.js` | **`4,265,248 B` (`4,165.28 KB` raw / `1,146.74 kB` Vite gzip)** | Isolated lazy-only |
| Isolated `gis-maplibre-*.js` chunk | `1,492,449 B` (`1,457.47 KB` raw / `395.75 KB` gzip) | `1,492,600 B` (`1,457.62 KB` raw / `405.94 kB` Vite gzip) | Lazy on 2D map open |
| Global Entry CSS (`dist/assets/index-*.css`) | `144,930 B` (`141.53 KB` raw / `25.23 KB` gzip) | **`120,926 B` (`118.09 KB` raw / `20.73 kB` Vite gzip)** | **-16.6% raw** |

---

### 2.2 Desktop (`1920×1080` Unthrottled) Core Web Vitals

| Route | Before FCP -> After FCP | Before LCP -> After LCP | Before CLS -> After CLS | Before TBT -> After TBT |
|---|---|---|---|---|
| `/` (Home) | `6,440 ms` cold (`544 ms` warm) -> **`1,356 ms`** | `10,132 ms` -> **`1,528 ms`** (**-84.9%**) | `0.0002` -> **`0.0024`** | `486 ms` -> **`8 ms`** (**-98.4%**) |
| `/about` | `1,320 ms` -> **`388 ms`** | `1,520 ms` -> **`480 ms`** (**-68.4%**) | **`0.3383`** -> **`0.0004`** | `235 ms` -> **`0 ms`** |
| `/properties` | `492 ms` -> **`416 ms`** | `916 ms` -> **`508 ms`** | **`0.2646`** -> **`0.0030`** | `80 ms` -> **`0 ms`** |
| `/properties/suburban-residential-development` | `616 ms` -> **`744 ms`** | `736 ms` -> **`872 ms`** | **`0.3395`** -> **`0.0005`** | **`2,642 ms`** -> **`10 ms`** (**-99.6%**) |
| `/land-development` | `624 ms` -> **`284 ms`** | `840 ms` -> **`340 ms`** (**-59.5%**) | **`0.3383`** -> **`0.0007`** | `200 ms` -> **`0 ms`** |
| `/gallery` | `788 ms` -> **`212 ms`** | `1,056 ms` -> **`312 ms`** (**-70.5%**) | **`0.3346`** -> **`0.0023`** | `233 ms` -> **`0 ms`** |
| `/join` | `2,144 ms` -> **`252 ms`** | `2,268 ms` -> **`352 ms`** (**-84.5%**) | **`0.2101`** -> **`0.0008`** | `206 ms` -> **`0 ms`** |
| `/contact` | `680 ms` -> **`260 ms`** | `840 ms` -> **`328 ms`** (**-61.0%**) | `0.0820` -> **`0.0007`** | `247 ms` -> **`0 ms`** |
| `/admin/login` | `620 ms` -> **`196 ms`** | `736 ms` -> **`240 ms`** (**-67.4%**) | `0.0002` -> **`0.0002`** | `187 ms` -> **`0 ms`** |
| `/projects` (alias) | — -> **`224 ms`** | — -> **`476 ms`** | — -> **`0.0009`** | — -> **`0 ms`** |

*Note on TTFB:* On loopback static `dist/` testing, HTML TTFB was `1–5 ms`; real unified Express API TTFB over loopback + live Atlas is reported in Section 2.5.

---

### 2.3 Mobile (`390×844`, `4×` CPU Throttle + `10 Mbps` Fast 4G) Core Web Vitals

| Route | Before FCP -> After FCP | Before LCP -> After LCP | Before CLS -> After CLS | Before TBT -> After TBT |
|---|---|---|---|---|
| `/` (Home) | **`9,144 ms`** -> **`680 ms`** (**-92.6%**) | **`11,176 ms`** -> **`1,480 ms`** (**-86.8%**) | `0.0000` -> **`0.0006`** | `2,296 ms` -> **`248 ms`** (**-89.2%**) |
| `/properties` | **`6,488 ms`** -> **`752 ms`** (**-88.4%**) | **`6,928 ms`** -> **`1,360 ms`** (**-80.4%**) | **`0.3627`** -> **`0.0002`** | `917 ms` -> **`288 ms`** |
| `/properties/suburban-residential-development` | **`6,492 ms`** -> **`816 ms`** (**-87.4%**) | **`7,688 ms`** -> **`1,224 ms`** (**-84.1%**) | **`0.3629`** -> **`0.0006`** | `1,704 ms` -> **`347 ms`** (**-79.6%**) |
| `/about` | **`7,928 ms`** -> **`1,020 ms`** (**-87.1%**) | **`7,928 ms`** -> **`1,652 ms`** (**-79.2%**) | **`0.3626`** -> **`0.0025`** | `611 ms` -> **`246 ms`** |
| `/land-development` | — -> **`804 ms`** | — -> **`1,432 ms`** | — -> **`0.0003`** | — -> **`143 ms`** |
| `/gallery` | — -> **`792 ms`** | — -> **`1,176 ms`** | — -> **`0.0003`** | — -> **`243 ms`** |
| `/join` | — -> **`844 ms`** | — -> **`1,212 ms`** | — -> **`0.0002`** | — -> **`248 ms`** |
| `/contact` | **`7,236 ms`** -> **`1,252 ms`** (**-82.7%**) | **`7,464 ms`** -> **`1,564 ms`** (**-79.0%**) | **`0.3629`** -> **`0.0003`** | `606 ms` -> **`197 ms`** |
| `/admin/login` | **`7,072 ms`** -> **`680 ms`** (**-90.4%**) | **`7,288 ms`** -> **`888 ms`** (**-87.8%**) | `0.0011` -> **`0.0000`** | `585 ms` -> **`27 ms`** (**-95.4%**) |

**All 9 Desktop routes and all 9 Mobile (`4×` CPU) routes pass the LCP <= 2.5s, FCP <= 1.8s, and CLS <= 0.1 Core Web Vitals targets cleanly.**

---

### 2.4 Image Payload Reduction (Desktop & Mobile AVIF/WebP Delivery)

| Route | Before Image KB (Desktop) | After Image KB (Desktop) | After Image KB (Mobile `390×844`) | Reduction |
|---|---:|---:|---:|---|
| `/` (Home Initial Paint) | `7,336.0 KB` | **`320.5 KB`** | **`226.1 KB`** | **-95.6% Desktop / -96.9% Mobile** |
| `/gallery` | `7,321.9 KB` | **`150.1 KB`** | **`413.1 KB`** | **-98.0% Desktop / -94.4% Mobile** |
| `/properties` | `3,932.5 KB` | **`221.8 KB`** | **`280.6 KB`** | **-94.4% Desktop / -92.9% Mobile** |
| `/land-development` | `2,944.7 KB` | **`333.7 KB`** | **`339.0 KB`** | **-88.7% Desktop / -88.5% Mobile** |
| `/about` | `1,465.2 KB` | **`138.7 KB`** | **`135.1 KB`** | **-90.5% Desktop / -90.8% Mobile** |
| `/properties/:slug` | `768.0 KB` | **`78.1 KB`** | **`83.5 KB`** | **-89.8% Desktop / -89.1% Mobile** |
| `/contact`, `/join`, `/admin/login` | `58.2 KB` | **`4.0 KB`** | **`9.4 KB`** | **-93.1% Desktop / -83.8% Mobile** |

---

### 2.5 Animation, Scrolling FPS, Offscreen Idle CPU & Mobile UX

| Measurement | Before (Baseline) | After Optimization | Delta |
|---|---:|---:|---|
| **Mobile `4×` CPU Scroll FPS** (`0 -> 2400 px` on `/`) | **`16.0 FPS`** (`116.7 ms` max frame) | **`88.0 FPS`** (`83.3 ms` max frame across 63 frames) | **+450% FPS** |
| **Desktop `1920×1080` Scroll FPS** (`0 -> 2800 px` on `/`) | `32.1 FPS` (`149.9 ms` max frame) | **`34.7 FPS`** (**`50.2 ms`** max frame across 69 frames) | **-66.5% peak spike** |
| **Offscreen Editorial Idle JS CPU (Desktop, 2s)** | **`531.9 ms`** (`11` layout calcs) | **`13.4 ms`** (`4` layout calcs) | **-97.5%** |
| **Offscreen Editorial Idle JS CPU (Mobile `4×` CPU, 2s)** | **`675.2 ms`** | **`75.7 ms`** (`0` layout calcs) | **-88.8%** |
| **Mobile `Toggle Menu` Click Latency to 2nd rAF** | `424.9 ms` | **`8.4 – 17.6 ms`** across `360–414 px` viewports | **-95.9% to -98.0%** |
| **Horizontal Overflow (`scrollWidth - clientWidth`)** | `0 px` | **`0 px`** on `360×800`, `390×844`, `414×896`, `768×1024`, `1366×768`, `1920×1080` | **0 px across all viewports** |
| **Mobile Menu Touch Button Rect (`Toggle Menu`)** | `36×36 px` | **`44×44 px`** | Compliant (`>= 44 px`) |

---

### 2.6 Cesium & MapLibre Lazy-Loading Verification

Measured via Chrome network resource tracking on `/properties/suburban-residential-development`, `/about`, `/join`, `/contact`, `/admin/login`, and `/?section=locations`:
- **Non-GIS routes (`/about`, `/join`, `/contact`, `/gallery`, `/land-development`, `/admin/login`)**: `loadedCesium: false`, `loadedMaplibre: false`.
- **Property Detail Initial Load (`/properties/suburban-residential-development` without `#explore-layout`)**:
  - `beforeGisExpand`: `loadedMaplibre: false`, `loadedCesium: false` (`jsKB = 521.7 KB`).
  - `after2dOpen` (clicking `2D Map` / Explorer button): `hasMaplibreCanvas: true`, `loadedCesiumCount: 0` (2D vector/satellite map operates cleanly without downloading the 4.26 MB Cesium chunk).
  - `after3dSwitch` (clicking `3D`): `hasCesiumCanvas: true`, `loadedCesium: true`, console/runtime errors = `0`.
- **Home Page 3D Earth (`/?section=locations`)**: `hasCesiumCanvas: true`, renders all `3` corridor pins, clicking `01 North Visakhapatnam` loads live property geometry (`hasBackLocationsBtn: true`), runtime errors = `0`.

---

### 2.7 Backend Compression, Caching & MongoDB Atlas Performance

| Metric / Endpoint | Before | After Optimization | Notes |
|---|---:|---:|---|
| `/api/public/bootstrap` wire bytes (`identity` -> `gzip` -> `br`) | `26,173 B` (uncompressed) | **`6,166 B` (`gzip`) / `6,174 B` (`br`)** | **-76.4% wire payload** (`br`/`gzip` via native Node `zlib`) |
| `/api/public/bootstrap` latency & headers | `563 ms`, `Cache-Control: no-store` | **`129.2 – 177.9 ms`** (loopback + Atlas), `Cache-Control: public, max-age=30, s-maxage=120, stale-while-revalidate=300`, `Vary: Origin, Accept-Encoding` | **CDN/browser cache enabled**; Vercel edge hits estimated `~20–50 ms` *(Estimate)* |
| `/api/properties` (`br`) | Uncompressed `no-store` | **`3,858 B` (`br`)**, `150.1 ms`, `Cache-Control: public, max-age=30, s-maxage=60, stale-while-revalidate=180` | Heavy `ventureGeo` geometry arrays omitted on list view |
| `/api/admin/dashboard` query fan-out & latency | **26 queries**, `1,137 ms`, `no-store` | **8 queries** (`4 $facet/$group` + `4` counts/recent), warm **`258.7 – 315.4 ms`** (cold `1,003.6 ms`), **`1,373 B` (`br`)**, `Cache-Control: private, no-store` | **-69% DB roundtrips**, ~`72%` faster warm latency |
| `ActivityLogs` retention | Unbounded growth (`768` docs) | **`expiresAt_1` TTL (`expireAfterSeconds: 0`, 90d default on new logs)** | Existing 768 logs preserved untouched |

**MongoDB `.explain('executionStats')` Post-Optimization Plans:**
- `Properties` bootstrap (`{ isPublished: true, isArchived: false }.sort({ featured: -1, createdAt: 1 })`): **`IXSCAN(isPublished_1_isArchived_1_featured_-1_createdAt_1)`**, `0` in-memory `SORT`, `0 ms`.
- `Plots` by property sorted by `plotNumber`: **`IXSCAN(propertyId_1_isArchived_1_plotNumber_1)`**, `0` in-memory `SORT`, `5 ms`.
- `Enquiries` active by status sorted by `enquiryDate`: **`IXSCAN(isArchived_1_status_1_enquiryDate_-1)`** (replaced `COLLSCAN + SORT`), `2 ms`.
- `SiteVisitRequests` pending sorted by `createdAt`: **`IXSCAN(isArchived_1_status_1_createdAt_-1)`** (replaced `COLLSCAN + SORT`), `2 ms`.
- `ActivityLogs` recent: **`IXSCAN(createdAt_-1)`** + `LIMIT`, `1 ms`.

---

## 3. Build, Regression & Functional Test Verification Results

| Test Case | Command / Scope | Result |
|---|---|---|
| **TypeScript + Server Typecheck + Vite Build** | `npm --prefix d:\Grace run build` (`tsc -b && tsc -p tsconfig.server.json && vite build`) | **PASS** (`0` errors, `12.53s`, `0` source maps) |
| **Safe Non-Destructive Atlas Index Sync** | `npx --prefix d:\Grace tsx server/scripts/syncIndexes.ts` | **PASS** (`0` existing indexes dropped; missing compound/TTL indexes synced) |
| **All 9 Public Routes + `/projects`** | Chrome 159 Desktop & Mobile HTTP load & DOM check | **PASS** (`errs: []` across all routes) |
| **Admin Login & Logout + Session Revocation** | Browser UI submit `/admin/login` -> `/admin/dashboard` -> Sign Out -> `POST /logout` -> `/me` returns `401` | **PASS** (`loginStatus: 200`, `logoutStatus: 200`, `postLogoutMeStatus: 401`, `errs: []`) |
| **Property CRUD & `bulkWrite` Plot Layout** | `POST /api/admin/properties` -> `PUT` -> `POST .../venture-layout` (2 plots via `bulkWrite`) -> `DELETE` cleanup | **PASS** (`201`, `200`, `bulkLayoutPlots: 2`, `200`) |
| **Plot CRUD (`AdminPlots`)** | `POST /api/admin/plots` -> `PUT` -> `DELETE ?permanent=true` | **PASS** (`201`, `plotUpdateOk: true`, `plotDelOk: true`) |
| **Enquiry & Site Visit Submission + CSV Stream** | `POST /api/enquiries`, `POST /api/site-visits`, `GET /api/admin/enquiries/export.csv` | **PASS** (`201`, `201`, streamed `200` containing temp row) |
| **Cloudinary Live Image Upload & Delete** | `POST /api/admin/media/upload` -> verify responsive `c_limit,f_auto,q_auto:good,w_1600` URL -> `DELETE /api/admin/media/:id` | **PASS** (`201`, provider `cloudinary`, `200` delete) |
| **2D MapLibre & 3D Cesium & Home Pin Navigation** | Property Detail 2D -> 3D toggle + `/?section=locations` Pin 01 click | **PASS** (`hasMaplibreCanvas: true`, `hasCesiumCanvas: true`, `pinCount: 3`, `errs: []`) |
| **Mobile Navigation (`360×800`, `390×844`, `414×896`, `768×1024`)** | Hamburger open + nav links visible + `overflowPx: 0` | **PASS** (`navOpenWorks: true`, `0 px` overflow everywhere) |
| **Atlas Post-Test Data Integrity** | Collection count audit after synthetic `[AUDIT-TEMP]` cleanup | **PASS** (`Properties: 3`, `Plots: 20`, `Media: 11`, `AdminUsers: 1`, `WebsiteSettings: 1`, `Enquiries: 0`, `SiteVisitRequests: 0`, `ActivityLogs: 768`) |

---

## 4. Remaining Bottlenecks & Future Considerations

1. **Inherent Chunk Sizes When GIS Engines Open:** When users explicitly enter the interactive `Home` Earth journey (`cesium`) or toggle the Property `2D` (`gis-maplibre`: `1,457.62 KB` raw / `405.94 kB` Vite gzip + `524.62 kB` worker) or `3D` (`gis-cesium`: `4,165.28 KB` raw / `1,146.74 kB` Vite gzip) map view, the mapping libraries themselves are necessarily heavy. Deferring both behind lazy imports protects all initial page loads, while further reduction of GIS library internals is bounded upstream by MapLibre & Cesium core engines.
2. **Legacy Unused Files Preserved Per Policy:** Under strict preservation constraints ("Do not remove unreferenced images or unrelated files without justification"), unused source assets (`public/assets/hero-coastal-valley.png`, duplicate `golden-coastal-valley-development.png` / `hero-landscape.*`, unused `cumulus-*.webp`) and root archives remain on disk outside the active runtime loading paths. Removing dead assets later alongside a `.vercelignore` would reduce static artifact storage size further (~5–8 MB).
3. **Seeded Database `Media` Records vs. Cloudinary:** Because existing seeded database records in `Media`/`Properties` intentionally retain their `/images/...` local URLs, uploading or migrating hero/gallery images via Admin -> Media Library cleanly activates Cloudinary `f_auto,q_auto:good,w_*` edge negotiation automatically (already wired in `ResponsivePicture.tsx`).
4. **Desktop WebGL Scroll Frame Variance Under Software/Emulated Drivers:** Continuous camera movement inside Cesium WebGL tile streaming during fast programmatic scroll jumps (`40px/frame`) averaged `34.7 FPS` (`50.2 ms` max frame) on headless Chrome D3D11/ANGLE, whereas actual user smooth wheel/Lenis scrolling offloads tile updates cleanly and mobile `4×` CPU reached `88 FPS` with paused offscreen rendering (`13.4 ms` idle JS on desktop, `75.7 ms` on `4×` mobile).
5. **Distributed Rate Limiting & CSP Reporting:** `express-rate-limit` (`server/middleware/auth.ts`) still uses in-memory storage across serverless instances (external Upstash/Redis required if strict multi-region rate limiting is needed), and `helmet` CSP remains permissive on inline styles/CDN tiles unless domain allowlists are locked down in Vercel deployment rules.
