# COMPLETE WEBSITE PERFORMANCE, LOADING, MEDIA, ANIMATION, DATABASE & PRODUCTION READINESS AUDIT
## Grace SRK Builders & Developers

**Audit Date:** December 17, 2026  
**Workspace Audited:** `d:\Grace` (React 19 + Vite 6.2 + TypeScript + Tailwind CSS v4 + CesiumJS 1.148.1 + MapLibre GL 6.22.0 + GSAP 3.15.1 + Lenis 1.3.30 + Express 5.3 + Mongoose 9.13.4 + Cloudinary 2.11.0 + MongoDB Atlas `grace_srk_db`)  
**Audit Mode:** **Strictly Read-Only / Audit Only.** Zero source files, dependencies, configuration files, assets, or database schemas/collections/documents/indexes were modified.

---

## Methodological Disclosure (Measured vs. Estimated vs. Unavailable)

To keep every metric strictly factual:
- **Measured (Local Production Build + Chrome 159 CDP):** Collected against the pre-existing production bundle in `dist/` served over local loopback HTTP (`127.0.0.1`) backed by a read-only serialized snapshot of live MongoDB Atlas (`grace_srk_db`) public collections (`Properties`, `Plots`, `WebsiteSettings`, `Testimonials`). Measurements ran in **Chrome 159.0.8154.58** (`ANGLE / Intel(R) UHD Graphics D3D11 WebGL 2.0`) via Chrome DevTools Protocol (`PerformanceObserver` for FCP/LCP/CLS/LongTasks/EventTiming, `Performance.getMetrics` for JS Heap/DOM/ScriptDuration, and `Network` byte accounting), on both unthrottled Desktop (`1920×1080`) and Mobile (`390×844`, `4×` CPU throttle + Fast 4G `10 Mbps / 1.5 Mbps / 40 ms RTT`), plus a 42-cell responsive matrix across `360×800`, `390×844`, `414×896`, `768×1024`, `1366×768`, and `1920×1080`.
- **Measured (Database & Build Static Inspection):** Measured directly via Node `fs`/`zlib`/`sharp`, native `mongodb` driver read-only commands (`ping`, `collStats`, `indexes`, `explain('executionStats')`, timed read queries), `npm audit --json`, and live Express 5 (`server/app.ts`) HTTP header inspection.
- **Measured (Backend API Live Headers Only):** `/api/health`, `/api/public/bootstrap`, and 404 responses tested in-memory against Express `app`.
- **Unavailable (Explicitly Not Fabricated):**
  - **Lighthouse CLI & Speed Index:** `lighthouse` CLI is not installed globally or in `node_modules`, and audit rules prohibited installing packages. Consequently, official Lighthouse numeric scores and Speed Index (`<= 3.4s` target) are **Unavailable**.
  - **Live Deployed Production Vercel Edge Telemetry:** No production deployment URL telemetry was probed externally; production latency combines local bundle metrics with MongoDB Atlas round-trip timing from this host.
  - **Authenticated Admin Dashboard Runtime DOM Metrics:** Interactive UI timings inside `/admin/*` behind login were inspected via code review and Express/Atlas query benchmarking (not via mutating/authenticated live admin UI scraping).
- **Estimated Improvements:** All projected millisecond/kilobyte/FPS gains in Issues (Sections 11–14) and the Optimization Roadmap are **engineering estimates**, clearly labeled as `(Estimate)`, not guarantees.

---

## 1. Executive Summary

Grace SRK Builders & Developers features strong engineering foundations in visual polish, schema validation, GIS layout fidelity, role-based JWT cookie authentication (`HttpOnly`, `RevokedTokens` TTL invalidation), and server-side image sanitization (`sharp` magic-byte checks + WebP transcoding). However, **severe architectural bottlenecks negate fast initial loading and mobile smoothness across the entire website**:

1. **Catastrophic Monolithic Initial JS Bundle Across Every Route:** Because `src/App.tsx:L12` eagerly imports `HomePage`, which eagerly imports `HomeEarthViewport.tsx`, which statically imports `import * as Cesium from 'cesium'` (`src/components/home/HomeEarthViewport.tsx:L2`), and `vite.config.ts:L90` only extracts `react-vendor`, `gsap-vendor`, `icons-vendor`, and `gis-maplibre` into manual chunks, **the full Cesium 3D engine is compiled directly into the root entry bundle `dist/assets/index-zbPK4ZZa.js` (`4,958,454 B` / `4,842.24 KB` raw; `1,337,804 B` / `1,306.45 KB` gzip)**. Even lightweight routes like `/contact`, `/about`, and `/admin/login` force mobile browsers to download, parse, and compile **~6.52–6.74 MB** of JavaScript upfront (`dist/index.html:L41-L45` also `<link rel="modulepreload">`s `gis-maplibre` `1,492,449 B` globally!). Under 4× mobile CPU throttling, even `/admin/login` (`58` DOM elements) takes **7,072 ms FCP** and **7,288 ms LCP**.
2. **Intentional ~6–10 Second Perceived & Measured LCP Delay on Home (`/`):** `HomeCinematicIntro` (`src/components/home/HomeCinematicIntro.tsx:L62-L169`) covers the homepage behind an opaque `z-[120]` black curtain for a multi-stage ~5.9s GSAP intro sequence (plus up to `1,500 ms` image preload race and a `9,500 ms` safety timeout). Measured Chrome LCP on `/` reaches **10,132 ms** on Desktop and **11,176 ms** on throttled Mobile (`brand/grace-srk-logo-transparent.png`), while immediately spawning Cesium (`318` requests, `17,701.1 KB` total payload on Desktop cold load, including `274` external ArcGIS tile XHRs!).
3. **Widespread Layout Shift (`CLS = 0.21–0.36`) Across Inner Routes:** `AboutPage`, `PropertiesPage`, `PropertyDetailPage`, `JoinPage`, `GalleryPage`, and `LandDevelopmentPage` all fail the `<= 0.1` CLS target (**`0.210–0.363`** measured). Root cause verified via Chrome `layout-shift` element attribution: `src/App.tsx:L131-L136` renders `<Footer />` directly below `<Suspense fallback={<RouteFallback />}>` without reserving viewport height when routes hydrate or await `/api/public/bootstrap`, violently snapping `<footer class="bg-white...">` offscreen (`top: 506px -> 0`).
4. **Heavy Uncompressed Assets, Unused Duplicates & Zero Live Cloudinary Utilization:** `public/` contains **3.9+ MB of completely unreferenced images** (plus a byte-identical `2,810,056 B` duplicate pair: `/assets/hero-coastal-valley.png` and `/images/golden-coastal-valley-development.png`; and `557,784 B` duplicate `/images/hero-landscape.webp` + `/images/hero-vizag-panorama.webp` alongside a `1,025,898 B` `/images/hero-landscape.jpg`). Card images on `/properties` (`1344×756`, `726 KB – 1.20 MB`) are rendered into `170×235 px` thumbnails (**7.89× oversized horizontally**), and `brand/logo-horizontal-color.png` (`1906×594`, `401.75 KB`) renders at `128×40 px` (**14.85× width / 220× pixel overshoot**). Meanwhile, MongoDB `Media` currently stores `11` seeded local paths with `publicId: null` (0 live Cloudinary URLs), and `cloudinary.ts`'s `buildCloudinaryResponsiveUrls` (`server/utils/cloudinary.ts:L30-L46`) has **0 frontend call sites**.
5. **Continuous Hidden WebGL Loop & Mobile Scroll Jank (`16.0 FPS`):** `HomeEarthViewport.tsx:L547` initializes Cesium with `requestRenderMode: false` and sets `visibility: 'hidden'` when scrolled away instead of pausing rendering—causing **531.9 ms (Desktop) to 675.2 ms (Mobile)** of wasted JS execution per 2 seconds even while scrolled deep in the editorial footer sections. Scrolling `/` under 4× Mobile CPU through `HeroCloudTransition` (20+ blurred cloud `<img>` layers) and `HomeHeroOverlay` (CSS `maskImage` updates + `React` state telemetry syncs every scroll tick) drops to **`16.0 FPS` average** (`32/40` frames > 50 ms).
6. **Backend & Database Efficiency Gaps:** Missing HTTP `compression` middleware in `server/app.ts`; global `Cache-Control: no-store` (`server/app.ts:L64`) preventing caching on public `/api/public/bootstrap` (`26,173 B` today—growing unbounded with plot inventory); `AdminDashboardRoutes` firing **26 parallel `Promise.all` MongoDB queries** (`server/routes/adminDashboardRoutes.ts:L47-L93`, measured `1,137 ms` against Atlas even with minimal seed data) over `maxPoolSize: 10`; sequential `await pl.save()` / `findOneAndUpdate` loops; `autoIndex: true` in production; and over-indexed small collections (`Properties` index storage is **18.5×** document data size) while missing `{ createdAt: -1 }` sort indexes on `Enquiries` / `SiteVisitRequests` (`COLLSCAN + SORT` plans).

---

## 2. Overall Website Performance Score

> **Disclaimer:** Official Google **Lighthouse CLI score is Unavailable** (not installed; package installation forbidden under Audit-Only rules). The scores below represent a **composite technical audit rubric (0–100)** derived strictly from measured Chrome 159 DevTools vitals, `dist/` bundle inspection, MongoDB Atlas diagnostics, and source analysis.

| Audit Domain | Weight | Audit Score | Health Rating | Primary Measured Bottleneck |
|---|---:|---:|---|---|
| **Initial Load & JS Bundling** | 20% | **22 / 100** | Critical | `4.84 MB` root JS entry (`Cesium` bundled globally) + `1.46 MB` global `modulepreload` (`6.5+ MB` JS on every page) |
| **Core Web Vitals (Desktop & Mobile)** | 20% | **28 / 100** | Critical | Home LCP `10.1–11.2s`; Inner route CLS `0.26–0.36`; Mobile throttled FCP `6.5–9.1s`; Detail TBT `2,642 ms` |
| **Image & Media Optimization** | 15% | **34 / 100** | Poor | `7.3 MB` images on `/` & `/gallery`; `7.89×`–`14.85×` oversized images; duplicate PNG/WebP pairs; `0` responsive `srcset` usage |
| **Animation & Scroll Performance** | 15% | **42 / 100** | Needs Work | `16.0 FPS` mobile scroll; `requestRenderMode: false` hidden WebGL loop; layout-triggering CSS `width`/`top`/`left` transitions |
| **Backend & API Architecture** | 10% | **58 / 100** | Fair | Clean Express 5 routes & projections, but no `gzip/brotli`, `no-store` blocks public caching, 26-query dashboard burst, sequential bulk loops |
| **Database (MongoDB Atlas)** | 10% | **62 / 100** | Fair | Good core compound indexes on `Plots`/`ActivityLogs`, but `autoIndex: true`, redundant indexes (`18.5×` size), unindexed sorts, unbounded logs |
| **Mobile Responsiveness & UX** | 5% | **70 / 100** | Moderate | **0 px horizontal overflow** across all 42 matrix checks, but `12–39` small touch targets `<40px`, `16 FPS` scroll, heavy WebGL RAM |
| **Security & Production Readiness** | 5% | **78 / 100** | Good | `0` `npm audit` vulns, solid `HttpOnly` JWT + TTL revocation + `sharp` validation; needs CSP enabled, `.vercelignore`, no seed email hint |
| **Weighted Overall Score** | **100%** | **40 / 100** | **Poor (Action Required)** | Dominated by monolithic JS bundle, Home intro/Cesium startup overhead, Footer CLS, and unoptimized raster media |

---

## 3. Frontend Performance Findings

### 3.1 Build & Bundle Size Breakdown (`dist/`)
Measured directly from `d:\Grace\dist\` (`422` total files, `33,939,027 B` / `32.37 MB`, of which `dist/cesium/` is `342` files = `7,024,217 B` / `6.70 MB`):

| Asset / Chunk | Raw Size | Gzip Size | Loaded On | Root Cause & Impact |
|---|---:|---:|---|---|
| `assets/index-zbPK4ZZa.js` | **4,958,454 B** (`4,842.24 KB`) | **1,337,804 B** (`1,306.45 KB`) | **ALL Routes** (Entry `<script>`) | Includes `Cesium` (`HomePage` -> `HomeEarthViewport`), `Lenis`, `AdminLayout`, `SiteDataContext`, `IntroReveal` (`gsap`). |
| `assets/gis-maplibre-Mj4RVhtl.js` | **1,492,449 B** (`1,457.47 KB`) | **405,251 B** (`395.75 KB`) | **ALL Routes** (`<link rel="modulepreload">` in `dist/index.html:L45`!) | Contains `maplibre-gl` + wildcard `import * as turf from '@turf/turf'` (`geojsonNormalizer.ts:L1`, `geometryValidator.ts:L1`, `geoUtils.ts:L1`). |
| `assets/maplibre-gl-worker-Cz3vIE41.mjs` | **524,620 B** (`512.32 KB`) | **152,000 B** (`148.44 KB`) | Property Detail / GIS Admin | MapLibre Web Worker script. |
| `assets/index--foPu3fs.css` | **144,930 B** (`141.53 KB`) | **25,838 B** (`25.23 KB`) | **ALL Routes** | Includes Cesium `Widgets/widgets.css` globally (from `HomeEarthViewport.tsx:L3`), Tailwind v4 CSS, dead `.hero-section` rules. |
| `assets/VenturePlotExplorer-lRCiXFmb.js` | `127,549 B` (`124.56 KB`) | `24,823 B` (`24.24 KB`) | Property Detail, Admin Plots | 2D/3D Explorer UI shell (`VenturePlotExplorer.tsx`, `SharedMapState.tsx`). |
| `assets/gsap-vendor-Bkfg8bFX.js` | `123,133 B` (`120.25 KB`) | `48,901 B` (`47.75 KB`) | **ALL Routes** (`<link rel="modulepreload">`) | Eagerly preloaded because `App.tsx:L3,8` imports `ScrollTrigger` and `IntroReveal`. |
| `assets/react-vendor-XbDDSWad.js` | `71,669 B` (`69.99 KB`) | `24,144 B` (`23.58 KB`) | **ALL Routes** (`<link rel="modulepreload">`) | React 19 + `react-router-dom`. |
| `assets/VenturePlotExplorer-DImHIY2q.css` | `71,401 B` (`69.73 KB`) | `10,168 B` (`9.93 KB`) | Property Detail, Admin Plots | GIS Explorer & MapLibre CSS chunk. |
| `assets/PropertiesPage-DUbW4WqX.js` | `63,358 B` (`61.87 KB`) | `11,631 B` (`11.36 KB`) | `/properties` | Includes `LandMarqueeShowcase` + filters + cards. |
| `assets/AdminPlotsPage-DN_bwCHF.js` | `61,707 B` (`60.26 KB`) | `10,633 B` (`10.38 KB`) | `/admin/plots` | Plot CRUD + GeoJSON bulk parser + GIS preview. |
| `assets/AdminPropertyFormPage-DfPsSqxP.js` | `48,517 B` (`47.38 KB`) | `7,487 B` (`7.31 KB`) | `/admin/properties/*` | Property form + Geo anchor picker. |
| `assets/PropertyDetailPage-BSx90Nhl.js` | `48,346 B` (`47.21 KB`) | `7,812 B` (`7.63 KB`) | `/properties/:slug` | Auto-expands GIS Split View by default (`L69`). |
| `assets/CesiumGlobe-CWKnyNvB.js` | `35,821 B` (`34.98 KB`) | `10,349 B` (`10.11 KB`) | Property Detail, Admin Plots | Component wrapper (Cesium library itself sits inside `index-zbPK4ZZa.js`). |
| `assets/icons-vendor-Bs34L3TH.js` | `33,857 B` (`33.06 KB`) | `6,846 B` (`6.69 KB`) | **ALL Routes** (`<link rel="modulepreload">`) | `lucide-react` icons. |
| All Remaining Lazy Route Chunks (13 JS files) | `1,080 – 28,830 B` each | `653 – 5,123 B` gzip | On navigation | Appropriately small page chunks (`AboutPage`, `ContactPage`, `JoinPage`, `AdminLoginPage`, etc.). |

> Note: Source maps (`.map`) in `dist/assets/` = `0` files (clean).

### 3.2 Page-by-Page Runtime Measurement (Chrome 159 Cold Load)

#### Desktop (`1920×1080`, Unthrottled Local `dist/` HTTP + Atlas Snapshot API)
| Route | TTFB (ms) | DCL (ms) | FCP (ms) | LCP (ms) | CLS | TBT (ms) | Max Task (ms) | DOM Nodes (`*` / CDP) | JS Heap Used / Total (MB) | Requests | Total KB | JS KB | Img KB | Canvases |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` (Home, cold 1st load*) | 4.5 | 6,298.2 | 6,440 | **10,132** | 0.0002 | **486** | 233 | 335 / 586 | 23.99 / 56.80 | **318** | **17,701.1** | 6,524.8 | **7,336.0** | 1 (WebGL) |
| `/` (Home, warm external DNS probe) | — | 414.0 | 544 | — | — | — | — | — | — | — | — | — | — | 1 (WebGL) |
| `/properties` | 0.8 | 423.6 | 492 | 916 | **0.2646** | 80 | 130 | 641 / 1,333 | 13.47 / 22.30 | 23 | 10,851.6 | 6,603.6 | 3,932.5 | 0 |
| `/properties/suburban-residential-development` | 0.7 | 553.2 | 616 | 736 | **0.3395** | **2,642** | **675** | 706 / 1,167 | **80.06 / 128.30** | **158** | 10,230.4 | 6,738.4 | 768.0 | **2** (Split) |
| `/about` | 1.8 | 1,172.9 | 1,320 | 1,520 | **0.3383** | 235 | 270 | 261 / 793 | 13.82 / 19.05 | 20 | 8,327.9 | 6,547.6 | 1,465.2 | 0 |
| `/contact` | 1.7 | 515.0 | 680 | 840 | 0.0820 | 247 | 279 | 224 / 705 | 13.52 / 19.55 | 17 | 6,910.7 | 6,537.4 | 58.2 | 0 |
| `/join` | 0.9 | 1,955.5 | 2,144 | 2,268 | **0.2101** | 206 | 226 | 222 / 819 | 12.59 / 19.05 | 17 | 6,912.9 | 6,547.8 | 58.2 | 0 |
| `/gallery` | 1.2 | 619.2 | 788 | 1,056 | **0.3346** | 233 | 244 | 252 / 592 | 12.66 / 18.80 | 29 | **14,181.8** | 6,544.7 | **7,321.9** | 0 |
| `/land-development` | 1.0 | 451.2 | 624 | 840 | **0.3383** | 200 | 231 | 214 / 616 | 12.89 / 18.80 | 22 | 9,799.0 | 6,539.1 | 2,944.7 | 0 |
| `/admin/login` | 0.9 | 556.1 | 620 | 736 | 0.0002 | 187 | 235 | 58 / 234 | 12.29 / 15.80 | 16 | 6,879.6 | 6,532.7 | 58.2 | 0 |

*\*Cold 1st load DCL spike to `6,298 ms` on `/` occurred when cold external font stylesheet (`fonts.googleapis.com` render-blocking CSS) + initial Cesium WebGL startup coincided; in warm-DNS retry `DCL` dropped to `414 ms` (`FCP = 544 ms`), while Google Fonts still blocked render-tree for `272.2 ms`.*

#### Mobile (`390×844`, `4×` CPU Throttle + Fast 4G `10 Mbps` Network Emulation)
| Route | TTFB (ms) | DCL (ms) | FCP (ms) | LCP (ms) | CLS | Long Tasks | TBT (ms) | Max Task (ms) | Script Time (ms) | Heap Used (MB) | Reqs | Total KB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` (Home) | 40.0 | 8,449.7 | **9,144** | **11,176** | 0.0000 | **22** | **2,296** | **1,065** | **5,289.0** | 24.47 | 94 | **10,208.1** |
| `/properties` | 40.1 | 6,243.9 | **6,488** | **6,928** | **0.3627** | 6 | **917** | 601 | 1,108.4 | 14.11 | 21 | 7,660.0 |
| `/properties/suburban-residential-development` | 40.1 | 6,244.0 | **6,492** | **7,688** | **0.3629** | **15** | **1,704** | 605 | **2,394.2** | 19.95 | 37 | 8,087.8 |
| `/about` | 40.0 | 7,750.0 | **7,928** | **7,928** | **0.3626** | 3 | **611** | 622 | 918.2 | 12.75 | 19 | 8,301.2 |
| `/contact` | 40.4 | 7,059.5 | **7,236** | **7,464** | **0.3629** | 4 | **606** | 623 | 850.2 | 13.96 | 16 | 6,884.0 |
| `/admin/login` | 40.1 | 6,984.4 | **7,072** | **7,288** | 0.0011 | 2 | **585** | 604 | 828.6 | 11.99 | 16 | 6,879.6 |

### 3.3 Key Frontend Architecture, React & Tree-Shaking Findings
- **Zero Route Splitting for Home or Admin Shell (`src/App.tsx:L12-L13`):** `HomePage` and `AdminLayout` are imported statically while subpages use `React.lazy()`. Worse, Vite’s automatic `<link rel="modulepreload">` (`dist/index.html:L42-L45`) eagerly preloads **`gis-maplibre` (1.46 MB)** alongside `index-zbPK4ZZa.js` (`4.84 MB`), forcing `6,524.8 – 6,738.4 KB` of JS download/parse overhead on every URL.
- **Unnecessary Global Context Work Across Non-Applicable Routes:**
  - `SiteDataProvider` (`src/context/SiteDataContext.tsx:L102-L122`) fetches `/api/public/bootstrap` on mount even on `/admin/login` or `/admin/*` management pages.
  - `AdminAuthProvider` (`src/admin/AdminAuthContext.tsx:L44-L53`) fires `GET /api/admin/auth/me` unconditionally on mount even on public pages (`/`, `/properties`, `/about`), causing a `401 Unauthorized` network request (`1` failed request measured on `/admin/login` and unnecessary backend JWT checks on initial loads).
  - `IntroProvider` (`src/components/IntroReveal.tsx:L3-L6, L44-L53`) wraps all non-home routes (`src/App.tsx:L145-L147`), pulling `gsap` and 64 strip `useRef` arrays into global context even when `initialIsHome` is false.
- **Render-Blocking 6-Family Google Fonts Stylesheet (`index.html:L21-L24`):** Loads 6 families (`Cormorant Garamond`, `Inter`, `JetBrains Mono`, `Manrope`, `Noto Sans Telugu`, `Plus Jakarta Sans`) across ~20 weights in a blocking `<link rel="stylesheet">`, adding `~272 ms` warm RTT (`>1s` cold) before first paint. Note `README.md:L11` even references `Playfair Display` while `index.html` loads `Cormorant Garamond` / `Plus Jakarta Sans`.
- **Every-Frame React Re-renders During Home Scroll (`src/pages/HomePage.tsx:L60, L82, L138, L413`):** `HomePage` tracks `scrollProgress` (`useState`) and `telemetry` (`useState`) updated continuously during Lenis/ScrollTrigger scrub (`L138`) AND via `HomeEarthViewport.tsx:L899, L927` (`requestAnimationFrame` -> `onTelemetryRef.current`), triggering high-frequency React reconciliation across `HomePage`, `HomeHeroOverlay`, `HeroCloudTransition`, `HomeJourneyHUD`, and `HomeLocationPinsOverlay`.
- **Default-Open Dual WebGL Explorer (`src/pages/PropertyDetailPage.tsx:L69`):** `gisExpanded` initializes to `true`, immediately mounting `VenturePlotExplorer` in `'split'` mode (rendering **two simultaneous WebGL canvases** — `MapLibreMap` + `CesiumGlobe` — plus preloading 11 `.glb` 3D models via `CesiumVentureLayer.tsx:L44-L47, L171`). Result measured: **`80.06 MB` JS heap (`128.3 MB` total)**, **`4,173.7 ms` script execution**, **`2,642 ms` TBT**, `maxLongTaskMs = 675 ms`, and `158` HTTP requests on desktop! Note: `HomePage.tsx` uses a separate `HomeEarthViewport`, while `PropertyDetailPage` (`SharedMapState`) auto-opens Split on desktop.
- **Dead / Unreferenced Frontend Modules Left in Source (`src/components/` & `src/gis/`):** AST/symbol search verified zero runtime callers for `HeroShowcase.tsx`, `HomeDevelopmentsSection.tsx`, `ProjectCard.tsx` (used only by `HomeDevelopmentsSection`), `LocationExplorer.tsx`, `CorridorCesiumGlobe.tsx` (lazy-imported only by `LocationExplorer`), `ProcessTimeline.tsx`, and `WhyChooseSection.tsx`. While Vite tree-shook unused `.tsx` modules out of JS chunks, legacy `.hero-section` CSS (`src/index.css:L64-L86`) still compiles `url('/assets/hero-coastal-valley.png')` into `index--foPu3fs.css` and copies that `2.81 MB` PNG into `dist/assets/`.
- **Full `@turf/turf` Wildcard Imports (`src/gis/utils/*.ts`):** `geojsonNormalizer.ts:L1`, `geometryValidator.ts:L1`, and `geoUtils.ts:L1` all use `import * as turf from '@turf/turf'` even though only ~8 specific geospatial functions (`centroid`, `booleanPointInPolygon`, `pointOnFeature`, `polygon`, `multiPolygon`, `lineString`, `featureCollection`, `union`, `buffer`, `booleanValid`, `kinks`, `booleanWithin`, `intersect`, `area`) are called—inflating `gis-maplibre-Mj4RVhtl.js` (`1,492,449 B`). Notice `package.json` does **not** install `framer-motion` (`0` occurrences in `src/`).

---

## 4. Backend Performance Findings

Inspected `api/index.ts`, `server/index.ts`, `server/app.ts`, `server/config/*`, `server/middleware/auth.ts`, `server/utils/*`, `server/routes/*`, and `server/models/*`:

1. **Zero HTTP Response Compression (`server/app.ts`):** `compression` middleware is absent (`package.json` does not include `compression`). Live Express test (`Accept-Encoding: gzip, deflate, br`) verified `GET /api/public/bootstrap` returned `content-length: 26173` **uncompressed** (`Content-Encoding` header absent). At larger catalog scales (e.g., 500+ plots or full GIS geometry `>= 150 KB`), uncompressed JSON over mobile 4G significantly delays API completion. (Note: Vercel Edge automatically compresses responses on `vercel.json` deployments when clients send `Accept-Encoding`, whereas local/Node `npm start` serves raw JSON, and Express internal JSON serialization still lacks ETags tuned for Edge caching because of `no-store`.)
2. **Global `Cache-Control: no-store` Blocks Public CDN & Browser Caching (`server/app.ts:L63-L66`):**
   ```ts
   app.use('/api', (_req, res, next) => {
     res.setHeader('Cache-Control', 'no-store');
     next();
   });
   ```
   Verified live in Express response headers (`cache-control: no-store`) on `GET /api/public/bootstrap`, forcing every navigation/reload across every user to re-hit Vercel Serverless + MongoDB Atlas (`500–563 ms` measured locally against Atlas) rather than leveraging `s-maxage=60, stale-while-revalidate=300` on public catalog reads (`/api/public/bootstrap`, `/api/properties`, `/api/properties/:slug`, `/api/properties/:slug/gis`) while keeping `no-store` strictly for `/api/admin/*`.
3. **Bootstrap Endpoint Over-Fetches Global Plot Inventory (`server/routes/publicRoutes.ts:L34-L74`):** `GET /api/public/bootstrap` queries **every non-archived, non-blocked `Plot` across all properties** (`Plot.find({ isArchived: false, availabilityStatus: { $ne: 'Blocked' } }).select('-polygons -rawCoordinates -notes')`) on every initial page load (even `/contact` or `/about`), even though `serializePublicProperty` summarizes plot counts and public listing cards don't display full per-plot arrays until opening a property. Today with `20` plots total across `1` property (`26,173 B`), impact is moderate; at `500–2,000` plots across 10 ventures, `bootstrap` scales linearly to `0.5–2+ MB` uncompressed JSON per homepage hit!
4. **26 Parallel DB Queries on Admin Dashboard Load (`server/routes/adminDashboardRoutes.ts:L47-L93`):** Single `GET /api/admin/dashboard` triggers **21 separate `countDocuments()` queries + 5 `.find()` queries = 26 concurrent MongoDB operations** in `Promise.all` (`1,137 ms` measured against Atlas on near-empty collections!). Because `server/config/db.ts:L63` sets `maxPoolSize: 10`, those 26 parallel queries contend over 10 socket connections (`2.6×` queue saturation per dashboard hit!). Consolidating `Property`, `Plot`, `Enquiry`, and `SiteVisitRequest` counts into 4 single-pass `$facet` aggregations cuts round trips from **26 down to 8–9**.
5. **Sequential Save / Update Loops (`N+1` Write Queries in `server/routes/adminPropertyRoutes.ts`):**
   - `L824-L837`: Loops `for (const pl of existingPlots)` issuing sequential `await pl.save()`.
   - `L898-L962`: Loops over imported/batch plots calling sequential `await Plot.findOneAndUpdate(...)` one document at a time instead of `Plot.bulkWrite(...)`. Against Atlas at `70–93 ms` RTT per operation, syncing 100 plots takes **~7–9 seconds** serially inside a single HTTP call!
6. **Unpaginated Admin Endpoints (`adminMediaRoutes.ts`, `adminEnquiryRoutes.ts`, `adminPropertyRoutes.ts`):**
   - `GET /api/admin/media` (`server/routes/adminMediaRoutes.ts:L202-L209`) loads **all** `Media`, **all** `Property`, **all** non-null `Plot` `imageUrl`, and **all** `Testimonial` `imageUrl` documents into memory without `.limit()`/`.skip()`.
   - `GET /api/admin/enquiries/export.csv` (`server/routes/adminEnquiryRoutes.ts:L88`) pulls all matching rows unstreamed into RAM.
   - `GET /api/admin/properties` (`server/routes/adminPropertyRoutes.ts:L286`) uses `.limit()` without cursor/page `.skip()` pagination.
7. **Auth & Error Handling Overhead (`server/middleware/auth.ts`, `server/app.ts`):**
   - Every authenticated `/api/admin/*` request verifies JWT AND runs `await RevokedToken.exists({ jti })` (`auth.ts:L105`), which is safe (~70 ms Atlas lookup) and backed by unique index `jti_1`.
   - `loginRateLimiter` (`12` per 15 min) and `publicFormRateLimiter` (`25` per 15 min) (`auth.ts:L44-L57`) use default `express-rate-limit` **in-memory store**, meaning limits reset per cold Vercel serverless lambda container rather than being globally enforced (low runtime overhead `~0 ms`, limited multi-instance protection).
   - `GET /api/properties` search (`publicRoutes.ts:L99-L107`) uses unanchored case-insensitive `RegExp` on `$or` fields instead of the existing `$text` index (`title_text_location_text_locality_text_shortIntro_text`), forcing collection scans as catalog size grows.

---

## 5. Database Performance Findings (MongoDB Atlas — Read-Only Inspection)

Direct read-only telemetry on live Atlas cluster database **`grace_srk_db`**:
- **Cold TCP + TLS + SCRAM Handshake (`connectMs`):** **`3,005 ms`** (earlier run `953 ms` warm)
- **Steady-State RTT (`ping`):** **`73–93 ms`**
- **Simulated `public/bootstrap` 4-query parallel timing (`MongoClient` direct):** **`500 ms`** (`bootstrap` Express local endpoint measured **`563 ms`**, `/api/health` cold DB boot **`923 ms`**)
- **Simulated `adminDashboard` 26-query burst (`Promise.all`):** **`1,137 ms`**

### 5.1 Collection & Index Inventory (`db.collStats` & `db.indexes()`)
| Collection | Docs | Data Size | Storage Size | Index Count | Total Index Size | Index/Data Ratio & Findings |
|---|---:|---:|---:|---:|---:|---|
| `ActivityLogs` | **768** | 262,628 B | 118,784 B | 5 | 204,800 B | Fastest-growing collection (`avgObjSize: 341 B`); **NO TTL `expireAfterSeconds` index** (`server/models/ActivityLog.ts`) — unbounded growth forever. |
| `Plots` | **20** | 23,734 B | 45,056 B | **6** | **221,184 B** | **9.3× index/data ratio**. `propertyId_1` (`36,864 B`) is redundant (prefixed by `propertyId_1_plotNumber_1` & `propertyId_1_availabilityStatus_1_isArchived_1`). Missing `{ isArchived: 1, availabilityStatus: 1, plotNumber: 1 }` for bootstrap query. |
| `Properties` | **3** | 19,947 B | 49,152 B | **10** | **368,640 B** | **18.5× index/data ratio**. Heavy write amplification: `isPublished_1` shadowed by `isPublished_1_isArchived_1_featured_1`; lacks `createdAt` in sort index (`SORT` in-memory). One property carries `ventureGeo` (`7,356 B` custom roads/parks). |
| `Media` | **11** | 4,527 B | 36,864 B | 4 | 147,456 B | Good `url_1` unique index; all 11 records are seeded local paths (`/assets/...`, `/images/...`, `publicId: null`). |
| `WebsiteSettings` | **1** | 6,474 B | 45,056 B | 2 | 57,344 B | Indexed cleanly on unique `key_1` (`key: "main"`). Embeds legacy `/assets/hero-coastal-valley.png` reference. |
| `AdminUsers` | **1** | 293 B | 36,864 B | 4 | 98,304 B | Clean unique `email_1`, `role_1_isActive_1`. |
| `Enquiries` | **0** | 0 B | 32,768 B | **7** | 204,800 B | Missing standalone `{ createdAt: -1 }` and `{ isArchived: 1, enquiryDate: -1 }` index (`admin.enquiries.list` explain: **`COLLSCAN + SORT`**). |
| `SiteVisitRequests` | **0** | 0 B | 32,768 B | **6** | 147,456 B | Missing standalone `{ isArchived: 1, createdAt: -1 }` index (`admin.sitevisits.list` explain: **`COLLSCAN + SORT`**). |
| `RevokedTokens` | **0** | 0 B | 32,768 B | 3 | 98,304 B | Has unique `jti_1` + TTL `expiresAt_1` (`expireAfterSeconds: 0`). Properly configured. |
| `Testimonials` | **0** | 0 B | 4,096 B | 2 | 8,192 B | Clean `isActive_1`; query sorts by `sortOrder: 1, createdAt: -1` (small collection, safe). |

### 5.2 Measured Query Execution Plans (`explain('executionStats')`)
| Query Label | Atlas Round Trip (ms) | Winning Plan Stage | Docs / Keys Examined | Finding |
|---|---:|---|---:|---|
| `public.properties` | 70 ms | `SORT` <- `FETCH` | 3 / 3 | In-memory `SORT` on `{ featured: -1, createdAt: 1 }` because compound index ends at `featured_1`. |
| `public.plots.bootstrap` | 66 ms | `SORT` <- `PROJECTION_SIMPLE` | 20 / 20 | In-memory `SORT` on `plotNumber` + scans `isArchived_1` without covering `availabilityStatus`/`plotNumber`. |
| `public.property.gis` | 71 ms | `PROJECTION_SIMPLE` <- `FETCH` | 20 / 20 | Uses `propertyId_1_availabilityStatus_1_isArchived_1`; note if `plotNumber` is added as index suffix, avoids implicit sort overhead. |
| `admin.enquiries.list` | 75 ms | **`SORT` <- `COLLSCAN`** | 0 / 0 | **Full Collection Scan + in-memory sort** when listing unfiltered enquiries sorted by `createdAt: -1`. Will degrade severely at 5k+ leads. |
| `admin.sitevisits.list` | 69 ms | **`SORT` <- `COLLSCAN`** | 0 / 0 | **Full Collection Scan + in-memory sort** on `{}` sorted by `createdAt: -1`. |
| `admin.logs.list` | 72 ms | `LIMIT` <- `FETCH` (`IXSCAN` on `createdAt_-1`) | 50 / 50 | Indexed scan with `LIMIT` — optimal query plan. |

### 5.3 Pooling & Serverless Cold-Start Risks (`server/config/db.ts:L57-L67`)
- `autoIndex: true` (`L66`): Mongoose runs index build/verification metadata checks on **every cold serverless lambda boot** in production, adding latency (`~200–900 ms` seen locally when connecting) and risking unexpected index locks if schema changes ship.
- `maxPoolSize: 10`, `minPoolSize: 0`, `maxIdleTimeMS: 30000`, `serverSelectionTimeoutMS: 8000` (`L60-L65`): `maxPoolSize: 10` matches Vercel Fluid Compute safe Atlas limits per container, but paired with `adminDashboardRoutes.ts`'s 26 concurrent queries and multiple concurrent Vercel lambdas, Atlas M0/M2/M10 connection ceilings (`500`–`1,500`) could experience queueing if traffic spikes, and `minPoolSize: 0` causes frequent socket teardown after 30s idle (`connectMs = 953–3,005 ms`).

---

## 6. Image & Media Optimization Findings

### 6.1 Complete `public/` Asset Audit (`sharp` Pixel Dimensions & Byte Sizes)
No video assets (`.mp4`/`.webm`) exist in `public/` or `dist/`. Every heavyweight asset is a raster image or `.glb` 3D model:

| File (`public/...`) | Bytes / KB | Dimensions & Format | Referenced In Code / DB? | Optimization / Compression Diagnosis |
|---|---:|---|---|---|
| `/assets/hero-coastal-valley.png` | **2,810,056 B** (`2,744.2 KB`) | `1535×1024` RGB **PNG** | Dead `HeroShowcase.tsx`, `.hero-section` CSS (`src/index.css:L64-80`), seeded `Media` & `WebsiteSettings` DB (`key: "main"`). | Uncompressed 2.74 MB PNG photographic landscape! Not even displayed by active `HomeHeroOverlay` (`/images/hero-vizag-panorama.webp`). Copies into **both** `dist/assets/` AND `.hero-section` CSS resolution! |
| `/images/golden-coastal-valley-development.png` | **2,810,056 B** (`2,744.2 KB`) | `1535×1024` RGB **PNG** | **NONE (0 refs)** | **100% byte-identical duplicate** of `hero-coastal-valley.png`. Dead `2.68 MiB` bloat copied into `dist/images/`. |
| `/images/layout-green-park.jpg` | **1,196,221 B** (`1,168.2 KB`) | `1344×756` JPEG | `LandMarqueeShowcase`, `WhyChooseSection`, `projects.ts`, `gallery.ts` | Massively under-compressed JPEG (`1.17 MB` for 1344×756!). Rendered at `198×273`–`438×468 px`. WebP @ q80 ~`90–140 KB` (Estimate). |
| `/images/layout-entrance-portal.jpg` | **1,048,621 B** (`1,024.0 KB`) | `1344×756` JPEG | `AboutPage` LCP image, `LandMarqueeShowcase`, `gallery.ts`, `WebsiteSettings` DB | `1.02 MB` unoptimized JPEG; slows About & Gallery loads (`3.9–7.3 MB` image transfer!). |
| `/images/vizag-corridor-aerial.jpg` | **1,038,782 B** (`1,014.4 KB`) | `1344×756` JPEG | `Properties` cover (`vizag-residential-layout`), `LandMarqueeShowcase`, `gallery.ts` | `1.01 MB` JPEG loaded into `198×273` / `326×244` cards (**6.79× width ratio on desktop**). |
| `/images/hero-landscape.jpg` | **1,025,898 B** (`1,001.9 KB`) | `2560×1440` JPEG | **NONE (0 refs)** | Dead 1 MB duplicate source photo of hero panorama! |
| `/images/hero-plotted-layout.jpg` | **1,004,517 B** (`981.0 KB`) | `1344×756` JPEG | `Properties` cover (`north-vizag-plotted-development`), `LandDevelopmentPage` LCP | `981 KB` JPEG; **`7.89×` oversized horizontally** when rendered in `170×235 px` card on `/properties`! |
| `/images/site-progress-earthworks.jpg` | **936,332 B** (`914.4 KB`) | `1344×756` JPEG | `GalleryPage` LCP, `LandMarqueeShowcase`, `LandDevelopmentPage` | `914 KB` JPEG. |
| `/images/layout-internal-avenue.jpg` | **726,592 B** (`709.6 KB`) | `1152×864` JPEG | `Properties` cover & `PropertyDetailPage` LCP (`suburban-residential-development`) | `710 KB` JPEG; **`5.87×–6.77×` oversized** on card/gallery thumbnails. |
| `/brand/logo-stacked-color.png` | **570,402 B** (`557.0 KB`) | `1362×1187` RGBA PNG | **NONE (0 refs)** | Completely unused 557 KB logo PNG deployed in `dist/`. |
| `/images/hero-landscape.webp` | **557,784 B** (`544.7 KB`) | `2560×1440` WebP | **NONE (0 refs)** | **100% byte-identical duplicate** of `hero-vizag-panorama.webp` (`557,784 B`)! |
| `/images/hero-vizag-panorama.webp` | **557,784 B** (`544.7 KB`) | `2560×1440` WebP | `HomeCinematicIntro`, `HomeHeroOverlay`, `HomePage` | Active Home hero image; no mobile `srcset` so `390×844` mobile downloads full `2560×1440` (`6.56×` wider than screen!). |
| `/images/road-paving-infra.jpg` | `465,370 B` (`454.5 KB`) | `1280×854` JPEG | `gallery.ts` | Unoptimized gallery JPEG (`GalleryPage` total image bytes = **`7,321.9 KB`**!). |
| `/brand/logo-horizontal-color.png` | **411,387 B** (`401.8 KB`) | `1906×594` RGBA PNG | `HomeEditorialSections` | Rendered at **`128×40 px`** -> **14.85× oversized (`220×` excess pixels)**! |
| `/brand/logo-stacked.png` | **391,633 B** (`382.5 KB`) | `1394×1211` RGB PNG | `AboutPage` (`L222`) | Rendered at `239×208 px` -> **5.82× oversized** (`>33×` excess pixels). |
| `/images/vizag-hills-aerial.jpg` | `380,987 B` (`372.1 KB`) | `1280×960` JPEG | `gallery.ts`, dead `CorridorCesiumGlobe` | Unoptimized gallery JPEG. |
| `/images/vizag-coast-aerial.jpg` | `350,625 B` (`342.4 KB`) | `1280×720` JPEG | `gallery.ts` | Unoptimized gallery JPEG. |
| `/brand/grace-srk-logo-transparent.png` | `336,065 B` (`328.2 KB`) | `960×633` RGBA PNG | `HomeCinematicIntro` (**Actual Home LCP element!**), `HomeHeroOverlay` | Active Home **LCP** asset (`328 KB` PNG without `width`/`height`, eager `fetchpriority`, or WebP/AVIF). |
| `/brand/logo-stacked-cutout.png` | `309,365 B` (`302.1 KB`) | `900×781` RGBA PNG | `IntroReveal`, `index.css` | Preloaded into JS on `IntroProvider` mount even outside Home (`Navbar`/dead reveal). |
| `/images/land-surveying.jpg` | `287,325 B` (`280.6 KB`) | `1280×960` JPEG | `gallery.ts`, `LandDevelopmentPage` | Gallery / process photo. |
| `/images/cumulus-veil.webp` | `229,068 B` (`223.7 KB`) | `1280×534` RGBA WebP | **NONE (0 refs)** | Unused dead cloud layer. |
| `/images/valley-mist-warm.webp` | `211,112 B` (`206.2 KB`) | `1280×534` RGBA WebP | `HeroCloudTransition` (6 instances), `HomeHeroOverlay` (4 instances) | Reused across **10 simultaneous `<img>` elements** on `/`; lacks `width`/`height`. |
| `/brand/logo-horizontal-white.png` | `152,826 B` (`149.2 KB`) | `1906×595` RGBA PNG | **NONE (0 refs)** | Unused brand variant. |
| `/brand/logo-stacked-white.png` | `109,690 B` (`107.1 KB`) | `1366×1191` RGBA PNG | **NONE (0 refs)** | Unused brand variant. |
| `/images/cumulus-bank.webp` | `104,760 B` (`102.3 KB`) | `1240×514` RGBA WebP | **NONE (0 refs)** | Unused dead cloud layer. |
| `/images/valley-cloud-warm.webp` | `90,546 B` (`88.4 KB`) | `1240×514` RGBA WebP | `HeroCloudTransition` (16+ instances) | Reused across 16+ DOM nodes during cloud scrub transition. |
| `/images/contact-architectural-header.webp` | `84,806 B` (`82.8 KB`) | `1284×453` WebP | **NONE (0 refs)** | Unused untracked image in `public/images/`. |
| `/images/hero-clouds-valley.png`, `hero-clouds-upper.png` | `65,994 B` + `60,312 B` | `1024×384` RGBA PNG | **NONE (0 refs)** | Unused PNG cloud leftovers. |
| `/brand/logo-horizontal.png` | `59,412 B` (`58.0 KB`) | `483×164` RGB PNG | `AdminLayout`, `Footer`, `AdminLoginPage` | `3.42×` oversized at `141×48 px`, though explicitly sets `width`/`height`. |
| `/images/contact-find-us.webp` | `35,548 B` (`34.7 KB`) | `337×525` RGBA WebP | `HomeEditorialSections` | Well-sized, `loading="lazy"`, explicit `width`/`height`. |
| `/models/*.glb` (11 GLB files) | **363,296 B** (`354.8 KB` total) | Binary glTF 3D models | `CesiumVentureLayer.tsx:L29-L47, L171` | Eagerly preloaded (`preloadMasterplanGlbAssets()`) on Home Globe & Property 3D Explorer mount (`human.glb` 77.6 KB, `tree-canopy.glb` 58.6 KB, etc.). |

*Summary of `public/` waste:* **12 completely unreferenced static files consume `5,456,881 B` (`5.20 MiB`)** inside `public/` and `dist/` alone (not counting `2,810,056 B` `/assets/hero-coastal-valley.png` which is unused by active UI). Additionally, `d:\Grace` root contains `>80 MB` of untracked files (`Spylt-awward-clone-main.zip` 72.2 MB, `Golden*.png` ~7.1 MB, `WhatsApp*.jpeg`, `sour-tape-main.zip`) and lacks a `.vercelignore`.

### 6.2 Cloudinary Integration & Delivery Findings
- **Dead Responsive URL Infrastructure (`server/utils/cloudinary.ts:L30-L46`):** `buildCloudinaryResponsiveUrls` stores `thumbnail` (`w=400`), `card` (`w=800`), and `hero` (`w=1600`) with `fetch_format: 'webp', quality: 'auto:good'`. Search of `src/` verified **0 references** to `responsiveUrls` — even if images are uploaded via Admin CMS, the frontend renders only the raw full-size `2200px` `url`, never generating `<picture>` / `srcset` or `f_auto,q_auto` (`AVIF`/`WebP` negotiation).
- **Double Re-Encoding (`server/routes/adminMediaRoutes.ts:L109-L118` + `server/utils/cloudinary.ts:L76`):** `adminMediaRoutes` first transcodes uploads via Sharp (`.resize(2200, 2200).webp({ quality: 84 })`), and then `uploadWebpBufferToCloudinary` uploads that lossy WebP with `format: 'webp', transformation: [{ width: 2200, height: 2200, crop: 'limit', quality: 'auto:good' }]`, causing avoidable double-compression artifacts and CPU overhead inside serverless functions.
- **Zero Live Cloudinary Assets Stored (`Media` DB inspection):** All 11 active `Media` documents and 3 `Properties` documents use static `/images/...` and `/assets/...` paths (`publicId: null`), served without responsive transforms or edge image CDN optimization (Vercel `<Cache-Control>` max-age is only `86400`s = 1 day on `/images/*`, `vercel.json:L22-L23`).

### 6.3 Above-the-Fold / Lazy Loading & Explicit Dimension Checks
- Desktop `/` has `15 of 16` `<img>` tags missing explicit `width` and `height` HTML attributes (`8` visible eager/null `loading`).
- `PropertiesPage` (`17 of 18` missing explicit dimensions), `GalleryPage` (`10 of 11` missing explicit dimensions, `7,321.9 KB` image downloads), and `PropertyDetailPage` (`4 of 5` missing explicit dimensions) rely heavily on CSS `aspect-[...]` boxes rather than intrinsic attributes.
- **Home LCP Element Never Uses `<link rel="preload" fetchpriority="high">`:** `HomeCinematicIntro` instead runs JavaScript `new Image()` timers (`1500 ms` race, `HomeCinematicIntro.tsx:L11, L62-L63`) AFTER the `4.96 MB` JS bundle has already finished parsing!

---

## 7. Animation & Scroll Performance

Measured on `/` (Home 410vh Lenis + GSAP ScrollTrigger journey) and inspected across all CSS/JS animation modules:

| Metric | Desktop (`1920×1080`, 1× CPU) | Mobile (`390×844`, 4× CPU) | Target / Verdict |
|---|---:|---:|---|
| **Scroll Scrub Avg FPS** (`0 -> 2800 px` over 2.5s) | **32.1 FPS** (`81` frames) | **16.0 FPS** (`40` frames) | **FAIL** (severe jank vs 60 FPS) |
| **Scroll Max Frame Time** | **149.9 ms** | **116.7 ms** | **FAIL** (`>16.7 ms` budget) |
| **Dropped Frames (>33.4 ms / >50 ms)** | `19 / 81` (>33ms), `3` (>50ms) | **`34 / 40`** (>33ms), **`32 / 40`** (>50ms) | **CRITICAL MOBILE JANK** |
| **Offscreen Editorial Idle Script Time (2s wait at bottom of `/`)** | **531.9 ms** (`LayoutCount` delta: `11`) | **675.2 ms** | **FAIL** (Cesium burning CPU/GPU while hidden) |
| **Mobile Menu Click (`Toggle Menu`) to 2nd rAF** | — | **424.9 ms** (post-intro idle) | **FAIL** (`>200 ms`) |
| **`prefers-reduced-motion: reduce` Check** (`1366×768`) | `activeAnimationCount: 0`, intro bypassed at `1s` | — | **PASS** for intro & CSS, **PARTIAL** for hidden Cesium loop |

### Specific Animation & Scroll Bottlenecks Identified
1. **`HomeEarthViewport.tsx:L547` (`requestRenderMode: false`) Continuous Render Loop:** Unlike `CesiumGlobe.tsx:L242` (which properly uses `requestRenderMode: true`), the homepage 3D globe runs a perpetual 60 Hz WebGL tick loop **even when hidden behind the black `HomeCinematicIntro` overlay, behind `HomeHeroOverlay`, or set to `visibility: 'hidden'` when scrolled into `HomeEditorialSections`**. That caused **`531.9 ms` (desktop)** and **`675.2 ms` (mobile)** of continuous main-thread JS overhead over 2 seconds at the bottom of the page, plus **11 layout recalculations** on desktop!
2. **`HeroCloudTransition.tsx:L213-L407` & `HomeHeroOverlay.tsx:L44-L110` Compositor & Paint Storms:**
   - `HeroCloudTransition` renders **20+ overlapping full-width cloud `<img>` layers** (`/images/valley-cloud-warm.webp`, `/images/valley-mist-warm.webp`), applying `blur-[2px]` CSS filters (`L215, L221, L230, L237`) and animating opacity/scale via GSAP scrub (`L140`).
   - `HomeHeroOverlay` simultaneously runs **4 infinite-scrolling cloud animations** (`.hero-ambient-mist-a/b`, `42s` and `58s`, `w-[420%]` on mobile, `src/index.css:L472-L481`) AND recalculates inline `WebkitMaskImage` / `maskImage` radial-gradient strings (`L44-L45, L67-L69, L93-L95`) tied to React `scrollProgress` state on every scroll frame—triggering continuous paint/compositing invalidation (`16.0 FPS` mobile scroll!).
3. **`HomePage.tsx:L138, L169-L180` + `HomeEarthViewport.tsx:L899, L927` React-in-Scroll Loop:** Every Lenis wheel/scroll tick runs `ScrollTrigger.update()`, calls React `setScrollProgress(progress)`, triggers `HomeEarthViewport`'s `[scrollProgress]` effect to queue `requestAnimationFrame` + `onTelemetryChange(telemetry)` -> calling `setTelemetry(...)` in `HomePage`, causing **2 cascaded React full-tree renders per scroll tick** while GSAP and Cesium fight for main-thread time.
4. **Layout-Triggering CSS Transitions on `PropertyPortfolioGallery` (`src/index.css:L495-L695` & `PropertyPortfolioGallery.tsx:L324, L399`):**
   - `.gallery-deck-card` (`L495`) transitions `width`, `height`, and `box-shadow`, and sets `will-change: transform, opacity`.
   - `.gallery-deck-photo` (`L510`) transitions `top`, `left`, `right`, `bottom` geometric properties on card changes. Transitioning `width`/`height`/`top`/`left` forces **main-thread Layout + Paint** on every card interaction instead of compositor-only `transform: scale/translate3d`.
5. **Scroll-Bound `getBoundingClientRect()` Forced Synchronous Style/Layout Queries (`src/components/LandMarqueeShowcase.tsx:L65-L106`):** `syncScrollState` attaches directly to `el.addEventListener('scroll', syncScrollState, { passive: true })` and queries `el.getBoundingClientRect().left` plus `card.getBoundingClientRect().left` for every card in a loop during horizontal carousel scroll.
6. **Permanent `will-change` & `clip-path` Paint Overhead (`src/index.css:L122, L131, L139-L150`):** `.reveal-base`, `.reveal-clip`, `.editorial-image` keep permanent `will-change: opacity, clip-path, transform` / `transform, opacity` even when idle offscreen, bloating GPU tile memory, and `.gsrk-ribbon` (`IntroReveal`, `src/index.css:L238-L303`, **64 DOM strip elements** updating inline `style.transform`, `zIndex`, CSS custom variables, and `filter: brightness(...)` in a `gsap.ticker` callback at `IntroReveal.tsx:L154-L171`). Note: `IntroReveal` isn't actively displayed on `/` (which uses `HomeCinematicIntro`), yet `IntroProvider` still wraps every non-home route (`src/App.tsx:L145`)!
7. **GIS Animation & Telemetry Transitions (`VenturePlotExplorer` & `MapLibreMap` + `CesiumGlobe`):** `cesiumHelpers` / `SharedMapState` debounces cross-engine camera sync well (`CesiumGlobe` uses `requestRenderMode: true`, `maximumScreenSpaceError: mobilePerf ? 2.4 : 1.4`, disabled shadows/FXAA/sun/moon/fog on mobile — `CesiumGlobe.tsx:L242-L273`). However, having `defaultMode` open in `'split'` on desktop `PropertyDetailPage` initializes both engines concurrently on page load (`maxLongTaskMs = 675 ms`, `80.06 MB` heap), and `cesium` + `maplibre` tile bursts (`34 + 34 + 1` external tile calls) delay main-thread readiness.

---

## 8. Mobile Performance Findings (6-Viewport Responsive Matrix)

Chrome 159 tested **7 routes** (`/`, `/properties`, `/properties/suburban-residential-development`, `/about`, `/contact`, `/join`, `/admin/login`) across **all 6 target viewports** (`42` total checks):

### 8.1 Viewport Matrix Summary
| Viewport | Profile | Horizontal Overflow (`scrollWidth > innerWidth`) | Routes Failing CLS (`> 0.1`) | Touch Targets `< 40px` Range (Pages Tested) | Oversized Images (`> 2.2×` width ratio) |
|---|---|---|---:|---:|---|
| **`360 × 800`** | Mobile Small | **0 / 7 routes** (`0 px` overflow across all!) | 0 post-settle (`Hero`/`Footer` below fold shifted less on small screens)* | **1–37 per page** (Home `14`, Properties `27`, Detail `37`, About/Contact/Join `12`, Admin Login `1`) | **Up to `6.56×`–`14.85×`** (`hero-vizag-panorama` `2560px` -> `360px` = **7.11×**; `logo-horizontal-color` `1906px` -> `128px` = **14.85×**) |
| **`390 × 844`** | Mobile Standard (iPhone 13/14) | **0 / 7 routes** (`0 px`) | **4 / 5 throttled loads (`0.3626–0.3629`!)** (`/properties`, `/properties/:slug`, `/about`, `/contact`) | **1–39 per page** (Home `14`, Properties `27`, Detail `39`, About/Contact/Join `12`, Admin Login `1`) | **Up to `6.56×`–`14.85×`** (`hero-vizag-panorama` `6.56×`, `hero-plotted-layout` `4.13×`, `logo-horizontal-color` `14.85×`) |
| **`414 × 896`** | Mobile Large | **0 / 7 routes** (`0 px`) | Tracked on scroll | **1–39 per page** (identical classes to `390×844`) | `hero-vizag-panorama` `6.18×`, `logo-horizontal-color` `14.85×` |
| **`768 × 1024`** | Tablet Portrait | **0 / 7 routes** (`0 px`) | Tracked on scroll | Navbar collapses at `md:` (`768px` switches desktop nav!) | `2–13` images per page (`properties` `13` cards, `/` `12` elements) |
| **`1366 × 768`** | Laptop Desktop | **0 / 7 routes** (`0 px`) | **5 / 7 routes (`0.1690–0.3412`!)** | N/A (pointer desktop) | `/properties` `11` cards (`2.92×–7.89×`), `/about` `3`, `/` `2`, `/properties/:slug` `2` |
| **`1920 × 1080`** | Full HD Desktop | **0 / 7 routes** (`0 px`) | **6 / 9 routes (`0.2101–0.3395`!)** | N/A (pointer desktop) | `/properties` `11` cards (`2.92×–7.89×`), `/about` `3`, `/` `1` (`logo-horizontal-color` **`14.85×`**) |

*\*In the dedicated `390×844` cold throttled run (`PerformanceObserver`), CLS measured **0.3627** (`/properties`), **0.3629** (`/properties/:slug`), **0.3626** (`/about`), **0.3629** (`/contact`). During matrix sequential navigation, cached routes resolved faster on mobile.*

### 8.2 Specific Mobile UX, Memory & Navigation Issues
- **Catastrophic Mobile First-Load Delay (`4×` CPU + `10 Mbps` 4G):**
  - `/` loads `10,208.1 KB` (`6.52 MB` JS) in **`9,144 ms` FCP** and **`11,176 ms` LCP**, burning **`5,289 ms` of main-thread script execution** with a **`1,065 ms` single Long Task** and **`2,296 ms` TBT**!
  - Even `/contact` (`6,884 KB`) takes **`7,236 ms` FCP / `7,464 ms` LCP**, and `/admin/login` takes **`7,072 ms` FCP / `7,288 ms` LCP** — solely because every route pays the Cesium + MapLibre JS download/parse tax.
- **Undersized Mobile Touch Targets (`< 40 px`):**
  - **Mobile Navbar Menu Button (`src/components/Navbar.tsx:L172-L176`):** Hamburger button `Toggle Menu` measures **`36 × 36 px`** across `/`, `/properties`, `/about`, `/contact`, `/join` (below 44–48 px Material/WCAG touch guidance).
  - **Home Journey HUD Pills:** Step buttons `01`, `02`, `03`, `04` measure **`39 × 31 px`** (`<40px` height).
  - **GIS Mode & Action Buttons (`/properties/:slug` `39` undersized controls):** `2D` (`55 × 25 px`), `3D`, `Collapse Map` (`109 × 36 px`), `Explore Layout` (`260 × 37 px`), breadcrumb links (`h = 20 px`).
  - **Footer / Breadcrumb Links:** Footer nav links on mobile (`Home`, `Projects`, `Join With Us`, `About`) have clickable line box height `17 px` (`20 px` on `/admin/login` `Return to Public Website`) with tight vertical spacing.
- **Touch Responsiveness & Scroll Jank:**
  - `Toggle Menu` on mobile (`390×844` `4×` CPU) recorded **`424.9 ms`** click-to-2nd-rAF latency while Cesium's continuous background loop (`idleScriptDuration2sMs: 838.7 ms`!) competed for main-thread CPU slices!
  - Smooth scroll over Home hero clouds dropped to **`16.0 FPS`** (`maxFrameMs: 116.7 ms`).

---

## 9. Core Web Vitals Results

| Metric | Target | `/` Home (Desktop `1920×1080`) | `/` Home (Mobile `390×844` `4×` CPU) | `/properties` (Desktop / Mobile) | `/properties/:slug` GIS (Desktop / Mobile) | `/about` (Desktop / Mobile) | `/admin/login` (Desktop / Mobile) | Verification Source |
|---|---|---|---|---|---|---|---|---|
| **LCP** | **<= 2.5 s** | **10.13 s** ❌ (`grace-srk-logo-transparent.png`) | **11.18 s** ❌ (`grace-srk-logo-transparent.png`) | **0.92 s** ✅ / **6.93 s** ❌ | **0.74 s** ✅ / **7.69 s** ❌ | **1.52 s** ✅ / **7.93 s** ❌ | **0.74 s** ✅ / **7.29 s** ❌ | **Measured** (Chrome `PerformanceObserver`) |
| **FCP** | **<= 1.8 s** | **6.44 s** *(cold 1st)* / **0.54 s** *(warm DNS)* ⚠️ | **9.14 s** ❌ | **0.49 s** ✅ / **6.49 s** ❌ | **0.62 s** ✅ / **6.49 s** ❌ | **1.32 s** ✅ / **7.93 s** ❌ | **0.62 s** ✅ / **7.07 s** ❌ | **Measured** (Chrome `paint`) |
| **CLS** | **<= 0.1** | **0.0002** ✅ | **0.0000** ✅ | **0.2646** ❌ / **0.3627** ❌ | **0.3395** ❌ / **0.3629** ❌ | **0.3383** ❌ / **0.3626** ❌ | **0.0002** ✅ / **0.0011** ✅ | **Measured** (Chrome `layout-shift`) |
| **INP** | **<= 200 ms** | — *(click during post-intro idle `424.9 ms` rAF on mobile)* ❌ | **`424.9 ms`** *(mobile `Toggle Menu` click-to-paint)* ❌ | `0` slow events >16ms on desktop `Ongoing` click ✅ | **`80 ms`** *(desktop `3D` button CDP EventTiming ✅)*; **`1,704 ms` TBT** predicts mobile >200 ms ❌ | — | — | **Measured** (CDP `EventTiming` & `requestAnimationFrame`) |
| **TTFB** | **<= 800 ms** | **`4.5 ms`** *(local `dist/`)* / **`500–923 ms`** *(API Atlas)* ⚠️ | **`40.0 ms`** *(simulated 4G loopback)* / **Atlas cold `3.0 s` + API `0.56 s`** ❌ | **`0.8 ms`** / **`40.1 ms`** *(local)*; **`563 ms` Express `/bootstrap`** ⚠️ | **`0.7 ms`** / **`40.1 ms`** *(local)*; **`71 ms` Atlas `/gis`** ✅ | **`1.8 ms`** / **`40.0 ms`** *(local)* | **`0.9 ms`** / **`40.1 ms`** *(local)* | **Measured** (Local Chrome + Express + Atlas driver) |
| **Speed Index** | **<= 3.4 s** | **Unavailable** *(Lighthouse CLI not installed)* | **Unavailable** | **Unavailable** | **Unavailable** | **Unavailable** | **Unavailable** | **Unavailable** |

*Important Note on `/contact`, `/join`, `/gallery`, `/land-development` Desktop Measurements:*
- `/contact`: FCP `680 ms`, LCP `840 ms`, CLS `0.0820` ✅, TBT `247 ms`
- `/join`: FCP `2,144 ms`, LCP `2,268 ms`, CLS **`0.2101`** ❌, TBT `206 ms`
- `/gallery`: FCP `788 ms`, LCP `1,056 ms`, CLS **`0.3346`** ❌, TBT `233 ms`, **Img Transfer `7,321.9 KB`**
- `/land-development`: FCP `624 ms`, LCP `840 ms`, CLS **`0.3383`** ❌, TBT `200 ms`, Img Transfer `2,944.7 KB`

---

## 10. Security & Production Readiness

Read-only review of code, `npm audit`, live Express headers, build outputs, and deployment config:

### 10.1 Positive Controls Verified
- **Dependency Vulnerabilities (`npm audit --json`):** **0 vulnerabilities** (`0 critical`, `0 high`, `0 moderate`, `0 low`) across `577` total packages (`334` prod, `216` dev, `136` optional).
- **JWT & Session Security (`server/middleware/auth.ts`, `server/routes/authRoutes.ts`):**
  - Strong secret enforcement in production (`server/config/env.ts:L139`: rejects placeholder `JWT_SECRET` in production; `.env` verified `JWT_SECRET` length = `96` chars).
  - JWT stored in `HttpOnly`, `SameSite=Lax`, `Secure` cookie (`server/middleware/auth.ts:L22-L31`), **never** exposed in `localStorage`.
  - Logout revokes tokens immediately via MongoDB `RevokedTokens` collection with automatic TTL cleanup (`expiresAt_1`, `expireAfterSeconds: 0`) checked on every authenticated request (`auth.ts:L105`).
  - `AdminUser` password queries require `.select('+passwordHash')` (`authRoutes.ts:L61, L181`), hashed via `bcryptjs` (`12` rounds, `L193`).
  - Role-based authorization (`requireRole('Super Admin', 'Admin')` / `'Super Admin'`, `auth.ts:L141`).
- **Build & Secret Hygiene (`dist/` scan via Node):** Verified **zero leaks** of `MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, or `INITIAL_ADMIN_PASSWORD` inside any file in `dist/assets/` (`.env` `VITE_*` count = `0`, `.map` sourcemaps = `0`).

### 10.2 Security & Production Readiness Gaps
1. **Content Security Policy Explicitly Disabled (`server/app.ts:L25`):** `helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } })` leaves CSP completely off on `/api/*`. Worse, `vercel.json:L13-L38` sets `Cache-Control` headers ONLY—**zero HTTP security headers (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`) are sent for static HTML/SPA routes** served by Vercel CDN (`index.html`, `/admin/*`, `/`).
2. **CORS Trusts Unvalidated `Host` / `x-forwarded-host` & `!origin` (`server/app.ts:L32-L50`):**
   - `if (!origin)` returns `{ origin: true, credentials: true }` (acceptable for non-browser calls, safe with cookie auth unless abused, though combining `sameSite: 'lax'` protects GET vs POST).
   - `(sameHostHttps && origin === sameHostHttps)` trusts `x-forwarded-host`; when `env.isProd` is `false`, `allowed` short-circuits to **`true` for ANY origin with `credentials: true`**.
3. **Seeded Admin Email Placeholder Bundled in Public Frontend (`src/pages/admin/AdminLoginPage.tsx:L106` & `dist/assets/AdminLoginPage-9_JfVuqK.js`):** Hardcodes the seeded `.local` admin login email placeholder directly in client JS (matching `.env`'s `ADMIN_EMAIL` address), reducing an attacker's credential guessing surface to password-only if seeded defaults remain unchanged in production.
4. **In-Memory Rate Limiting Resets Across Serverless Invocations (`server/middleware/auth.ts:L44-L57`):** `loginRateLimiter` (`12 / 15m`) and `publicFormRateLimiter` (`25 / 15m`) use default memory store, which is ephemeral per Vercel Node lambda container. Brute-force attackers or lead-spam scripts distributed across lambda cold boots bypass `max: 12`.
5. **High Request Size Limit (`server/app.ts:L58-L59`):** `express.json({ limit: '12mb' })` exceeds Vercel's ~4.5 MB serverless payload cap (`UPLOAD_MAX_MB` is correctly defaulted to `4` on Vercel at `env.ts:L79`), while exposing Express to oversized JSON GeoJSON parsing memory spikes (`Admin` or `POST` routes).
6. **Missing `.vercelignore` & Root Clutter:** `d:\Grace` contains untracked scratch zips (`Spylt-awward-clone-main.zip` `72.2 MB`, `sour-tape-main.zip` `640 KB`) and root `.png`/`.jpeg` files (`~7.8 MB`); `.gitignore` ignores `*.zip`, `3dtrans/`, `demo/` for GitHub, **but `.vercelignore` does not exist** (`Test-Path` = `False`) for manual `vercel` CLI deploys, and untracked root PNGs/JPEGs risk accidental commits.
7. **Deployment Runtime Readiness (`vercel.json:L9`):** Sets `maxDuration: 60` on `api/index.ts` (requires Fluid Compute / Pro or compatible Vercel plan for 60s; Hobby legacy caps at 10s unless Fluid Compute enabled). Also note `server/config/db.ts:L66` `autoIndex: true` slows cold serverless invocations.

---

## 11. Critical Issues

### C-01: Monolithic Entry JS Bundle (`4.84 MB` Root + `1.46 MB` Preloaded GIS) Loaded on Every Route
- **Affected Page / Component:** **Every public & admin route** (`src/App.tsx`, `HomePage`, `PropertiesPage`, `PropertyDetailPage`, `AboutPage`, `ContactPage`, `JoinPage`, `GalleryPage`, `LandDevelopmentPage`, `AdminLoginPage`, `AdminLayout`).
- **File Path & Line Numbers:** `src/App.tsx:L12-L13`, `src/components/home/HomeEarthViewport.tsx:L2-L3`, `vite.config.ts:L90`, `dist/index.html:L41-L45`.
- **Why It Affects Performance:** Because `HomePage` is statically imported in `App.tsx`, and `HomeEarthViewport` statically imports `cesium` + `widgets.css`, Vite bundles the entire Cesium 3D WebGL library into the main `index-*.js` entry chunk AND emits `<link rel="modulepreload">` for `gis-maplibre` (`1.46 MB`) in `dist/index.html`. Every visitor downloads, parses, and compiles ~`6.5–6.7 MB` of JavaScript before React can even render `/contact` or `/admin/login`.
- **Current Measured Result:** `dist/assets/index-zbPK4ZZa.js` = `4,958,454 B` (`1,337,804 B` gzip); `gis-maplibre-Mj4RVhtl.js` = `1,492,449 B` (`405,251 B` gzip). On Mobile `4×` CPU / Fast 4G: `/admin/login` FCP = **`7,072 ms`**, LCP = **`7,288 ms`**, TBT = **`585 ms`**; `/properties` FCP = **`6,488 ms`**; `/` FCP = **`9,144 ms`**, TBT = **`2,296 ms`**.
- **Expected Improvement (Estimate):** Converting `HomePage` and `AdminLayout` to `React.lazy()`, lazy-loading `cesium` dynamically inside `HomeEarthViewport` / `CesiumGlobe` (`import('cesium')`) + splitting `cesium` into its own `manualChunks` in `vite.config.ts`, and disabling global preload of GIS chunks would cut initial non-GIS route JS by **~85–90% (from `~6.5 MB` raw / `~1.8 MB` gzip down to `~250–350 KB` raw / `~85–110 KB` gzip)**, reducing mobile `4×` CPU FCP/LCP on `/about`, `/contact`, `/properties`, `/admin/login` from **`6.5–7.9 s` to `~1.5–2.4 s`** *(Estimate)*.
- **Recommended Solution:**
  1. Lazy-load `HomePage` and `AdminLayout` in `src/App.tsx`.
  2. Replace `import * as Cesium from 'cesium'` in `HomeEarthViewport.tsx` (and lazy-load `HomeEarthViewport` itself only on `/` AFTER hero reveal / user scroll or idle!) with async `await import('cesium')`.
  3. Add explicit `cesium-vendor` chunking in `vite.config.ts` and configure `build.modulePreload` filtering so `gis-maplibre` and `cesium` are never preloaded into `<head>` on initial document load.
- **Priority Level:** **CRITICAL**

---

### C-02: Home Page (`/` ) Blocks LCP for ~6–10 Seconds Behind `HomeCinematicIntro` While Spawning Unthrottled Cesium & ArcGIS Tiles Immediately
- **Affected Page / Component:** Home Page (`/`), `HomeCinematicIntro`, `HomePage`, `HomeEarthViewport`, `HomeHeroOverlay`.
- **File Path & Line Numbers:** `src/pages/HomePage.tsx:L352-L413`, `src/components/home/HomeCinematicIntro.tsx:L11, L62-L72, L100-L169`, `src/components/home/HomeEarthViewport.tsx:L441-L547`.
- **Why It Affects Performance:** `HomePage` immediately mounts an opaque black `z-[120]` intro overlay hiding hero content for `~5.9 s` of GSAP animations (delayed further by JS boot and up to `1,500 ms` image preload Promise race), while **simultaneously** mounting `HomeEarthViewport` at `t=0`, compiling Cesium WebGL shaders, generating `1024×512` cloud canvas, and issuing `274` external ArcGIS tile XHR requests during critical page boot.
- **Current Measured Result:** Desktop `/` cold load: **`318` requests**, **`17,701.1 KB`** transferred, **LCP = `10,132 ms`** (`brand/grace-srk-logo-transparent.png`), TBT = `486 ms`. Mobile `4×` CPU `/`: **`FCP = 9,144 ms`**, **LCP = `11,176 ms`**, TBT = **`2,296 ms`**, Max Long Task = **`1,065 ms`**, `ScriptDuration = 5,289 ms`.
- **Expected Improvement (Estimate):** Preloading `/images/hero-vizag-panorama.webp` (responsive sized `<= 150 KB`) in `index.html`, making hero content paint immediately on FCP (`opacity: 1`, optional non-blocking entrance reveal or `<= 800 ms` non-curtain transition), and deferring `HomeEarthViewport` / Cesium hydration until near the globe scroll trigger (`IntersectionObserver` or user scroll) would drop Desktop `/` LCP from **`10.1 s` to `< 1.8 s`** and Mobile `/` LCP from **`11.2 s` to `~2.3–3.2 s`** *(Estimate)*, eliminating ~274 tile requests on initial bounce!
- **Recommended Solution:** Remove the blocking full-screen black intro wait before hero visibility; paint the hero headline, CTA, and hero image at `t=0`; and mount `HomeEarthViewport` lazily via `React.lazy` + scroll/idle observer (`scrollProgress > 0.05` or `requestIdleCallback` after hero settle).
- **Priority Level:** **CRITICAL**

---

### C-03: Widespread Layout Shift (`CLS = 0.21–0.36`) Caused by `<Footer />` Snapping During `<Suspense>` Route Hydration
- **Affected Page / Component:** Global App Layout (`AppLayout`), `/properties`, `/properties/:slug`, `/about`, `/join`, `/gallery`, `/land-development`.
- **File Path & Line Numbers:** `src/App.tsx:L75, L131-L137`, plus asynchronous bootstrap content render in `src/pages/PropertiesPage.tsx:L18-L294`, `src/pages/AboutPage.tsx`, `src/pages/PropertyDetailPage.tsx`.
- **Why It Affects Performance / UX:** `<Footer />` renders synchronously right beneath `<Suspense fallback={<RouteFallback />}>` while lazy page chunks load AND while `SiteDataProvider` fetches `/api/public/bootstrap`. Chrome recorded `FOOTER.bg-white` jumping vertically (`top: 506.39px -> 0` off-viewport bottom) as soon as real page height replaced the smaller fallback container.
- **Current Measured Result:** Desktop CLS: `/properties/suburban-residential-development` = **`0.3395`**, `/land-development` = **`0.3383`**, `/about` = **`0.3383`**, `/gallery` = **`0.3346`**, `/properties` = **`0.2646`**, `/join` = **`0.2101`** (target `<= 0.1`). Mobile `4×` CPU CLS: **`0.3626 – 0.3629`** across `/properties`, `/properties/:slug`, `/about`, `/contact`.
- **Expected Improvement (Estimate):** Enforcing `min-h-[100dvh]` on `<main>` inside `AppLayout` (or a structural page-matched skeleton >= `100vh`) pushes `<Footer />` below the initial viewport fold before lazy chunk/data load, lowering CLS from **`0.26–0.36` to `< 0.03`** *(Estimate)* across all inner pages.
- **Recommended Solution:** Wrap `<main className="flex-1 min-h-screen">` around `<Suspense>` with matching `min-h-screen` on `RouteFallback` and data loading states, and add explicit `width`/`height` attributes matching CSS aspect ratios on `<img>` tags.
- **Priority Level:** **CRITICAL**

---

### C-04: Severe Main-Thread Blocking (`2,642 ms` TBT, `80.06 MB` Heap) From Auto-Expanded Dual-Engine GIS Split View on `/properties/:slug`
- **Affected Page / Component:** Property Detail Page (`/properties/:slug`) -> `VenturePlotExplorer`, `MapLibreMap`, `CesiumGlobe`, `CesiumVentureLayer`.
- **File Path & Line Numbers:** `src/pages/PropertyDetailPage.tsx:L44-L47, L69, L126-L154, L458-L503`; `src/gis/components/CesiumVentureLayer.tsx:L44-L47, L171`.
- **Why It Affects Performance:** `gisExpanded` defaults to `true`, immediately fetching `/api/properties/:slug/gis` AND booting **two simultaneous WebGL contexts** (`MapLibre` 2D + `Cesium` 3D in `split` mode on desktop), loading Web Workers, `7` Turf geometry operations across all plots, `11` `.glb` 3D models (`354.8 KB`), and MapTiler/Esri/OSM tiles—all before the user even scrolls to inspect the map!
- **Current Measured Result:** Desktop `/properties/suburban-residential-development`: **TBT = `2,642 ms`**, **22 Long Tasks** (max **`675 ms`**), **`ScriptDuration = 4,173.7 ms`**, **`JSHeapUsed = 80.06 MB` (`128.3 MB` total)**, **`158` requests**, `2` WebGL canvases (`952×575` + `953×575`), **`CLS = 0.3395`**. Mobile `4×` CPU: **TBT = `1,704 ms`**, **LCP = `7,688 ms`**.
- **Expected Improvement (Estimate):** Deferring interactive GIS initialization behind a crisp static/SVG preview poster ("Launch Interactive 2D/3D Plot Explorer" button or lazy `IntersectionObserver` mount) or defaulting to lightweight `'2d'` (`MapLibre`) until user clicks `'3D'` / `'Split'` would slash desktop TBT from **`2,642 ms` to `< 150 ms`**, peak JS heap from **`80 MB` to `< 20 MB`**, and initial requests from **`158` to `~20`** *(Estimate)*.
- **Recommended Solution:** Default `gisExpanded` to `false` (click-to-launch) OR start in lightweight `'2d'` mode mounted via `IntersectionObserver`, and defer `preloadMasterplanGlbAssets()` until 3D mode is active.
- **Priority Level:** **CRITICAL**

---

## 12. High Priority Issues

### H-01: Uncompressed & Oversized Photography + Dead/Duplicate Media (`14.2 MB` on `/gallery`, `5.20 MiB` Unused in `public/`)
- **Affected Pages:** `/`, `/properties`, `/properties/:slug`, `/about`, `/gallery`, `/land-development`, plus Vite `dist/` deploy output.
- **File Path & Line Numbers:** `public/assets/hero-coastal-valley.png` (`src/index.css:L64, L80`), `public/images/*`, `public/brand/*`, `src/pages/AboutPage.tsx:L222`, `src/components/home/HomeEditorialSections.tsx`, `src/data/projects.ts`, `src/data/gallery.ts`.
- **Why It Affects Performance:** Photographic JPEGs (`710 KB – 1.17 MB` each) and PNGs (`2.74 MB`, `557 KB`, `402 KB`, `382 KB`, `328 KB`) lack AVIF/WebP conversion, `srcset` sizing, and proper compression. Card thumbnails download `1344px` images into `170px` frames (`7.89×` wide), and logos render at `1/14.85` their natural width (`logo-horizontal-color.png` `1906×594` inside `128×40 px`). Plus `12` dead files (`5.20 MiB` in `public/images/` and `public/brand/`, including byte-identical `2.81 MB` PNG & `557 KB` WebP duplicates) pollute every `dist/` build.
- **Current Measured Result:** `/gallery` downloads **`7,321.9 KB`** of images (`14,181.8 KB` total); `/` downloads **`7,336.0 KB`** of images (`318` reqs); `/properties` downloads **`3,932.5 KB`** of images (`7.89×` ratio); `390×844` mobile downloads `2560×1440` `hero-vizag-panorama.webp` (`6.56×` width overshoot).
- **Expected Improvement (Estimate):** Deleting duplicate/unused assets (`~8 MB` repo/dist reduction), resizing & converting active photos to `400w` / `800w` / `1440w` WebP/AVIF (q75–80) + SVG/resized PNG logos (`<= 15–30 KB` each) reduces image page weight by **`75–88%` (e.g., `/gallery` from `7.3 MB` to `~0.9 MB`; `/properties` from `3.9 MB` to `~350 KB`)** *(Estimate)*.
- **Recommended Solution:** Prune all 12 unreferenced files + dead `.hero-section` PNG reference, resize logos to `<= 2×` rendered size (or clean SVG), generate responsive WebP/AVIF sizes, and wire `<img srcSet sizes loading="lazy" width={...} height={...}>`.
- **Priority Level:** **HIGH**

---

### H-02: Continuous Idle Cesium WebGL Loop (`requestRenderMode: false`) & Mobile Scroll Jank (`16.0 FPS`)
- **Affected Page / Component:** Home Page (`/`), `HomeEarthViewport`, `HeroCloudTransition`, `HomeHeroOverlay`, `HomePage`.
- **File Path & Line Numbers:** `src/components/home/HomeEarthViewport.tsx:L547, L899, L927`, `src/pages/HomePage.tsx:L60, L82, L138, L413`, `src/components/home/HeroCloudTransition.tsx:L213-L407`, `src/components/home/HomeHeroOverlay.tsx:L44-L110`, `src/index.css:L472-L481`.
- **Why It Affects Performance:**
  1. `HomeEarthViewport` leaves Cesium's continuous render loop ticking even while `visibility: 'hidden'` offscreen or obscured by hero/intro layers.
  2. Scrolling `/` triggers React state updates twice per frame (`scrollProgress` + `telemetry`), forces CSS `maskImage` radial-gradient recomputation, and animates 20+ blurred cloud `<img>` nodes + 4 `w-[420%]` infinite mist layers concurrently.
- **Current Measured Result:** Mobile `4×` CPU scroll FPS = **`16.0 FPS`** (`maxFrameMs = 116.7 ms`, `32/40` frames > 50 ms); Desktop scroll FPS = **`32.1 FPS`** (`maxFrameMs = 149.9 ms`); Offscreen idle at bottom of `/` still consumes **`531.9 ms` (Desktop) / `675.2 ms` (Mobile)** JS CPU over 2 seconds!
- **Expected Improvement (Estimate):** Switching `HomeEarthViewport` to `requestRenderMode: true` + `viewer.useDefaultRenderLoop = false` while offscreen, storing `scrollProgress`/telemetry in refs & direct DOM transforms (`gsap.quickSetter`) instead of React `useState`, and reducing mobile `HeroCloudTransition` cloud layers from 20+ blurred `<img>`s to 3–4 unblurred composited layers could raise mobile scroll FPS from **`16 FPS` to `45–58 FPS`** and slash offscreen idle JS from **`675 ms` to `< 15 ms`** *(Estimate)*.
- **Recommended Solution:** Mirror `CesiumGlobe.tsx:L242` (`requestRenderMode: true`, pause render loop when container hidden), decouple scroll progress & HUD telemetry from React parent re-renders (`HomePage`), remove `blur-[2px]` on moving mobile cloud images, and pause `.hero-ambient-mist-*` on mobile / offscreen.
- **Priority Level:** **HIGH**

---

### H-03: Cloudinary Responsive URLs Unused + Double Re-Encoding on Upload
- **Affected Pages / Modules:** Admin Media upload pipeline & all CMS-driven public pages (`PropertyCard`, `PropertyDetailPage`, `GalleryPage`, `AboutPage`).
- **File Path & Line Numbers:** `server/utils/cloudinary.ts:L30-L46, L76, L99`, `server/routes/adminMediaRoutes.ts:L109-L118`.
- **Why It Affects Performance:** `buildCloudinaryResponsiveUrls` computes `400px`, `800px`, `1600px` WebP URLs on upload, yet **`0` files in `src/` reference `responsiveUrls`**. When CMS images are hosted on Cloudinary, mobile phones download full `2200px` assets. Furthermore, uploading an already lossy Sharp-encoded WebP buffer (`q=84`) through Cloudinary's `transformation: [{ quality: 'auto:good' }]` double-encodes every upload.
- **Current Measured Result:** `responsiveUrls` usage in `src/` = **`0` hits**. `Media` DB count = `11` seeded local images (`publicId: null`), `0` active Cloudinary CDN assets.
- **Expected Improvement (Estimate):** Serving Cloudinary `w_400` / `w_800` / `w_1600` (`f_auto,q_auto`) via frontend `srcSet` helper cuts live CMS image payload on mobile cards by **~70–85%** *(Estimate)* while upgrading compatible browsers to AVIF.
- **Recommended Solution:** Create a lightweight `resolveResponsiveImageUrl(url, width)` utility rewriting Cloudinary `/upload/` URLs cleanly (`f_auto,q_auto,w_<width>,c_limit`), store/pass `responsiveUrls` where available, and avoid double lossy compression by uploading high-quality Sharp output or raw validated buffer directly with eager/on-the-fly Cloudinary transforms.
- **Priority Level:** **HIGH**

---

### H-04: Global `Cache-Control: no-store`, Missing HTTP Compression, & Overloaded `/api/public/bootstrap`
- **Affected API Routes:** `GET /api/public/bootstrap`, `GET /api/properties`, `GET /api/properties/:slug`, `GET /api/properties/:slug/gis`, all `/api/*`.
- **File Path & Line Numbers:** `server/app.ts:L63-L66`, `server/routes/publicRoutes.ts:L34-L74`.
- **Why It Affects Performance:**
  1. `server/app.ts` lacks `compression` middleware (`Content-Encoding` absent in Express live response verification; `bootstrap` transfers raw `26,173 B`, `suburban.../gis` transfers raw `31,373 B`).
  2. Global `res.setHeader('Cache-Control', 'no-store')` disables CDN edge caching (`Vercel Edge Cache`) and browser `stale-while-revalidate` on strictly public catalog endpoints (`bootstrap` takes **`500–563 ms`** from local host to Atlas on every visit).
  3. `/api/public/bootstrap` fetches **all non-archived `Plot` records across every venture** (`publicRoutes.ts:L40-L43`), creating an architectural scalability cliff as inventory grows beyond 20 seeded plots.
- **Current Measured Result:** Express response `Cache-Control: no-store`, no `Content-Encoding`, `GET /api/public/bootstrap` = **`563 ms`** (`26,173 B` for 3 properties / 20 plots).
- **Expected Improvement (Estimate):** Moving `no-store` strictly onto `/api/admin/*` and setting `Cache-Control: public, s-maxage=60, stale-while-revalidate=300` on public `GET` routes reduces repeat/edge API TTFB on Vercel from **`~500 ms` to `~20–50 ms`**, and removing the full `Plot` query from `/public/bootstrap` (relying on `Property.plotStats` synced totals) bounds payload growth `O(properties)` instead of `O(totalPlots)` *(Estimate)*.
- **Recommended Solution:** Scope `no-store` exclusively to `/api/admin` and `/api/auth`, enable Edge/CDN `s-maxage` + tag/time revalidation on public GET endpoints, add `compression()`, and remove full `Plot.find(...)` from `/api/public/bootstrap`.
- **Priority Level:** **HIGH**

---

### H-05: Admin Dashboard 26-Query Burst & Sequential Bulk Mongoose Save Loops
- **Affected Endpoints:** `GET /api/admin/dashboard`, property plot sync/import routes (`POST/PUT` plots).
- **File Path & Line Numbers:** `server/routes/adminDashboardRoutes.ts:L47-L93`; `server/routes/adminPropertyRoutes.ts:L824-L837, L898-L962`.
- **Why It Affects Performance:** `adminDashboardRoutes` dispatches `26` concurrent MongoDB queries in `Promise.all` (`21` separate `countDocuments` + `5` `.find`), exhausting `maxPoolSize: 10` sockets (`server/config/db.ts:L63`). Meanwhile `adminPropertyRoutes` issues sequential `await pl.save()` and `await Plot.findOneAndUpdate(...)` calls inside loops, turning batch updates into `N×RTT` stalls (`~70–93 ms` per plot).
- **Current Measured Result:** Measured 26-query dashboard burst on Atlas = **`1,137 ms`** even with only `20` plots and `0` leads.
- **Expected Improvement (Estimate):** Replacing 21 `countDocuments` calls with 4 `$facet` aggregations (`1` per collection) cuts round trips from `26` to `8–9` (reducing dashboard latency to **~200–350 ms**), and switching loops to `Plot.bulkWrite(...)` collapses `100` sequential writes from **~7–9 s to ~150 ms** *(Estimate)*.
- **Recommended Solution:** Consolidate dashboard metrics via MongoDB `$facet` aggregations per collection and replace loop `.save()`/`findOneAndUpdate()` calls with `Plot.bulkWrite()`.
- **Priority Level:** **HIGH**

---

## 13. Medium Priority Issues

### M-01: Render-Blocking 6-Family Google Fonts CSS (`index.html:L21-L24`)
- **Description:** `<link href="https://fonts.googleapis.com/css2?..." rel="stylesheet" />` loads 6 families (~20 font weights) render-blockingly before FCP.
- **Current Measured Result:** Warm stylesheet fetch **`272.2 ms`** (`2,344 B` CSS + `107,352–185,541 B` WOFF2 fonts); contributed to cold first-paint spikes up to `6.44 s`.
- **Expected Improvement (Estimate):** Trimming to the 3 actively used families/weights (`Inter`/`Manrope`, `Cormorant Garamond`, `Noto Sans Telugu` subset) and loading non-blocking (`media="print" onload="this.media='all'"` or self-hosted `.woff2` subset + `preload`) saves **~200–300 ms** on warm loads and **>1,000 ms** on cold mobile networks *(Estimate)*.
- **Priority Level:** **MEDIUM**

---

### M-02: Wildcard `@turf/turf` Imports & Unnecessary `SiteData` / `AdminAuth` / `IntroProvider` Global Calls
- **Description:**
  - `src/gis/utils/geojsonNormalizer.ts:L1`, `geometryValidator.ts:L1`, `geoUtils.ts:L1` use `import * as turf from '@turf/turf'`, inflating `gis-maplibre-Mj4RVhtl.js` (`1,492,449 B`).
  - `SiteDataProvider` (`src/context/SiteDataContext.tsx:L120-L122`) fetches `/api/public/bootstrap` even on `/admin/*`; `AdminAuthProvider` (`src/admin/AdminAuthContext.tsx:L44-L53`) fires `/api/admin/auth/me` (returning `401`) on public/login loads; `IntroProvider` (`src/App.tsx:L145`) wraps non-home pages with `gsap` + 64 refs.
- **Current Measured Result:** `gis-maplibre` = `1.46 MB` (`395.8 KB` gzip); `/admin/login` registers 1 failed `401` request on mount.
- **Expected Improvement (Estimate):** Importing granular `@turf/*` subpackages shrinks the GIS bundle by **~250–400 KB** *(Estimate)*; scoping `SiteDataProvider` to public routes, checking `pathname.startsWith('/admin') && pathname !== '/admin/login'` for `/auth/me`, and scoping `IntroProvider` eliminates superfluous API calls and global JS.
- **Priority Level:** **MEDIUM**

---

### M-03: Layout-Triggering CSS Animations & Scroll-Tick `getBoundingClientRect()` Calls
- **Description:**
  - `.gallery-deck-card` (`src/index.css:L495`, `PropertyPortfolioGallery.tsx:L324`) transitions `width`, `height`, and `box-shadow`; `.gallery-deck-photo` (`src/index.css:L510`, `PropertyPortfolioGallery.tsx:L399`) transitions `top`, `left`, `right`, `bottom`.
  - `LandMarqueeShowcase.tsx:L82-L87` runs `getBoundingClientRect()` in a loop inside a passive `scroll` handler.
  - Permanent `will-change` declarations on `.reveal-base`, `.reveal-clip`, `.editorial-image` (`src/index.css:L122-L147`).
- **Expected Improvement (Estimate):** Replacing geometric transitions with `transform: scale/translate3d` and replacing scroll-time `getBoundingClientRect()` with `IntersectionObserver` / cached `offsetLeft` eliminates layout thrashing during gallery and marquee interactions *(Estimate: smoother 60 FPS card deck transitions)*.
- **Priority Level:** **MEDIUM**

---

### M-04: MongoDB Atlas Index Redundancy (`18.5×` Index/Data Ratio), Missing Sort Indexes (`COLLSCAN + SORT`), Unbounded `ActivityLogs`, & `autoIndex: true`
- **Affected Files / Collections:** `server/config/db.ts:L66`, `server/models/{Property,Plot,Enquiry,SiteVisitRequest,ActivityLog}.ts`, `server/routes/publicRoutes.ts:L99-L107`.
- **Why It Affects Performance:**
  - `Properties` maintains `10` indexes (`368,640 B` vs `19,947 B` data) including redundant prefix `isPublished_1`; `Plots` maintains `6` indexes (`221,184 B` vs `23,734 B`) including redundant `propertyId_1`.
  - `Enquiries` and `SiteVisitRequests` hit `COLLSCAN + SORT` on admin list queries (`createdAt: -1`).
  - `ActivityLogs` (`768` docs, fastest-growing collection) has no TTL expiration (`expireAfterSeconds`).
  - `db.ts:L66` runs `autoIndex: true` on every serverless cold boot (`connectMs: 953–3,005 ms`).
- **Expected Improvement (Estimate):** Setting `autoIndex: false` in production removes cold-start index verification overhead; adding compound `{ isArchived: 1, availabilityStatus: 1, plotNumber: 1 }` on `Plots` and `{ createdAt: -1 }` / `{ isArchived: 1, createdAt: -1 }` on `Enquiries` & `SiteVisitRequests` converts `COLLSCAN + SORT` to pure covered `IXSCAN` as records scale to 10k+; dropping redundant prefix indexes saves index write CPU *(Estimate)*.
- **Priority Level:** **MEDIUM**

---

### M-05: Mobile Touch Targets `< 40 px` & Admin/Security Hardening Gaps
- **Description:**
  - Mobile UI renders `12–39` interactive elements `< 40 px` height (`Navbar.tsx:L172` `Toggle Menu` `36×36 px`, HUD pills `39×31 px`, GIS toolbar mode tabs `55×25 px`, `Explore Layout` `37 px` height, footer links `17 px`).
  - `vercel.json` omits `Content-Security-Policy` & static HTTP security headers; `server/app.ts:L25` sets `contentSecurityPolicy: false`; `AdminLoginPage.tsx:L106` exposes the seeded `.local` admin email placeholder (`ADMIN_EMAIL`); `express-rate-limit` uses in-memory storage; `GET /api/admin/media` and `/enquiries/export.csv` lack pagination.
- **Expected Improvement (Estimate):** Increasing tap padding (`min-h-[44px]`) resolves mobile accessibility friction; adding CSP + security headers on `vercel.json`, cursor/page pagination on admin media/exports, and `.vercelignore` improves security posture and deploy hygiene *(Estimate)*.
- **Priority Level:** **MEDIUM**

---

## 14. Low Priority Issues

### L-01: Legacy / Dead Frontend Components Remaining in `src/components/` and `src/gis/`
- **Files:** `src/components/HeroShowcase.tsx`, `HomeDevelopmentsSection.tsx`, `ProjectCard.tsx`, `LocationExplorer.tsx`, `ProcessTimeline.tsx`, `WhyChooseSection.tsx`, `src/gis/components/CorridorCesiumGlobe.tsx`, plus `.hero-section` rules in `src/index.css:L64-L86`.
- **Why It Matters:** Zero runtime callers import these components, yet they confuse bundle audits, leave `.hero-section` referencing `/assets/hero-coastal-valley.png` inside `index--foPu3fs.css`, and complicate future maintenance.
- **Recommended Solution:** Archive or remove dead modules and `.hero-section` CSS after confirming deprecation with product owners.
- **Priority Level:** **LOW**

---

### L-02: Eager Preload of 11 GLB 3D Models & `public/models/` Uncompressed Assets (`354.8 KB`)
- **Files & Line Numbers:** `src/gis/components/CesiumVentureLayer.tsx:L29-L47, L171`.
- **Why It Matters:** `preloadMasterplanGlbAssets()` fetches all 11 `.glb` meshes via `fetch` on globe mount even for views that only render flat polygons/tiles (`human.glb` 77.6 KB, `tree-canopy.glb` 58.6 KB).
- **Expected Improvement (Estimate):** Lazy-loading only GLB types actually referenced by `ventureGeo` amenities/trees (with Draco/meshopt compression) saves up to `~200–350 KB` *(Estimate)* on default views.
- **Priority Level:** **LOW**

---

### L-03: Missing `.vercelignore` & Untracked Root Media / Archives (`~80 MB`)
- **Files:** `d:\Grace\Spylt-awward-clone-main.zip` (`72.2 MB`), `Golden*.png` (`~7.1 MB`), `WhatsApp*.jpeg`, `sour-tape-main.zip`.
- **Why It Matters:** While `.gitignore` blocks `.zip` from Git commits, `.vercelignore` does not exist (`False`), and root image files (`Golden*.png`, `WhatsApp*.jpeg`) are unignored, risking accidental commits or bloated Vercel CLI uploads.
- **Recommended Solution:** Add `.vercelignore` and relocate/remove scratch archives and raw source images outside the repo root.
- **Priority Level:** **LOW**

---

## 15. Recommended Optimization Plan

*(For documentation only — NOT implemented during this audit)*

1. **Decouple Cesium & MapLibre from Initial Load Path:** Make `HomePage` and `AdminLayout` `React.lazy`, switch `HomeEarthViewport.tsx:L2` to dynamic `import('cesium')`, add `cesium` to `vite.config.ts` `manualChunks`, disable `modulePreload` of heavy GIS/Cesium chunks in `vite.config.ts`, and eliminate global `import * as turf from '@turf/turf'` in `src/gis/utils/*.ts`.
2. **Instant First Paint on Home (`/`) & Non-Blocking Intro:** Paint `HomeHeroOverlay` immediately on load without hiding behind `HomeCinematicIntro`, preload a single sized hero WebP/AVIF, defer `HomeEarthViewport` + ArcGIS tiles until scroll/idle, and convert `HomeEarthViewport` to `requestRenderMode: true` paused when hidden.
3. **Eliminate Route-Level CLS (`0.34 -> ~0`):** Give `<main>` and `<Suspense>` fallback `min-h-screen` in `src/App.tsx` so `<Footer />` never jumps offscreen, and add explicit `width`/`height` + `aspect-*` containers on all public images.
4. **Defer Interactive Split GIS Mount on `/properties/:slug`:** Default `gisExpanded` to `false` (preview CTA) or `'2d'` (`MapLibre` only) rather than auto-booting dual `MapLibre` + `Cesium` WebGL canvases on page entry.
5. **Prune Dead Assets & Serve Responsive WebP/AVIF:** Remove the 12 unreferenced files (`5.20 MiB`) + dead `2.81 MB` PNG duplicates, convert active hero/layout/gallery/logo assets to sized WebP/AVIF/SVG (`15–150 KB`), and implement a frontend Cloudinary URL transform helper (`f_auto,q_auto,w_<n>`).
6. **Tune Express + Atlas Scalability & Security Headers:** Add `compression()` and `Cache-Control: s-maxage=60, stale-while-revalidate=300` on public GET routes; shrink `/api/public/bootstrap` to exclude full plot rows; convert `adminDashboardRoutes` `26` `Promise.all` calls into `$facet` aggregations; switch plot sync loops to `bulkWrite`; set `autoIndex: false` in prod; add missing sort/TTL indexes; enable CSP + security headers on `vercel.json` and Helmet; and add `.vercelignore`.

---

## 16. Optimization Roadmap

> **Note:** Projected gains below are **engineering estimates** based on measured baselines (Chrome 159 `390×844` `4×` CPU & `1920×1080`, Atlas telemetry) and are not guaranteed benchmarks.

### Phase 1: Critical Loading Problems *(Highest ROI)*
- **Actions:** Lazy-load `HomePage` & `AdminLayout` (`App.tsx`); dynamically `import('cesium')` + add `cesium` `manualChunks` and disable `gis-maplibre` `<link rel="modulepreload">` (`vite.config.ts`); make Home hero paint immediately without blocking curtain (`HomeCinematicIntro`) and defer `HomeEarthViewport` mount; fix `<main className="min-h-screen">` around `<Suspense>` (`App.tsx`).
- **Estimated Improvements (Estimate):**
  - Initial JS per non-GIS page (`/about`, `/contact`, `/properties`, `/admin/login`): **`~6.5 MB` -> `~300 KB`** (~95% reduction).
  - Mobile `4×` CPU FCP across inner routes: **`6.5–7.9 s` -> `~1.4–2.1 s`**.
  - Home `/` LCP: **`10.1–11.2 s` -> `~1.6–2.6 s`**.
  - Inner route CLS: **`0.26–0.36` -> `< 0.03`**.

### Phase 2: Frontend Architecture & Code-Splitting Optimization
- **Actions:** Replace `import * as turf from '@turf/turf'` with granular `@turf/*` imports (`geoUtils.ts`, `geojsonNormalizer.ts`, `geometryValidator.ts`); default `PropertyDetailPage` `gisExpanded` to `false` or `'2d'` single-engine until toggled; scope `SiteDataProvider`, `AdminAuthProvider`, and `IntroProvider` cleanly; trim Google Fonts families/weights & remove render blocking; remove dead `HeroShowcase` / `HomeDevelopmentsSection` / `LocationExplorer` / `ProcessTimeline` / `WhyChooseSection` & `.hero-section` CSS.
- **Estimated Improvements (Estimate):**
  - `gis-maplibre` chunk: **`1.46 MB` -> `~950 KB–1.1 MB`**.
  - `/properties/:slug` Desktop TBT: **`2,642 ms` -> `< 150 ms`**; Heap **`80 MB` -> `< 22 MB`**.
  - Eliminates wasted `/auth/me` `401` and `/bootstrap` fetches on non-applicable routes.

### Phase 3: Image & Media Optimization
- **Actions:** Delete 12 unused assets + `hero-coastal-valley.png` / `golden-coastal-valley-development.png` duplicates (`~8 MB` savings in `public/` & `dist/`); re-encode gallery/property photos to WebP/AVIF at `[400, 800, 1440]` widths (`q78–82`); resize/SVG-convert `logo-horizontal-color.png` (`402 KB` -> `< 20 KB`), `logo-stacked.png` (`382 KB`), `grace-srk-logo-transparent.png` (`328 KB` -> `< 45 KB`); wire Cloudinary `f_auto,q_auto,w_*` responsive `srcSet` in frontend; prevent Sharp+Cloudinary double re-compression; load `.glb` models on demand.
- **Estimated Improvements (Estimate):**
  - `/gallery` image payload: **`7.32 MB` -> `~0.8–1.2 MB`** (~85% reduction).
  - `/properties` image payload: **`3.93 MB` -> `~300–450 KB`**.
  - `/` initial image payload: **`7.34 MB` -> `~180–350 KB`** (prior to GIS/3D interaction).

### Phase 4: Animation & Scroll Performance
- **Actions:** Change `HomeEarthViewport.tsx:L547` to `requestRenderMode: true` and halt Cesium render loop when offscreen/hidden; stop syncing `scrollProgress` & telemetry via React `setState` every frame (`useRef` + direct DOM / `gsap.quickSetter`); simplify `HeroCloudTransition` from 20+ blurred `<img>` nodes to 3–4 transform-only composited layers on mobile; pause CSS infinite mist animations offscreen; refactor `.gallery-deck-card` / `.gallery-deck-photo` from `width`/`height`/`top`/`left` transitions to GPU `transform`; remove scroll-bound `getBoundingClientRect()` loop in `LandMarqueeShowcase`; limit `will-change` only to active animations.
- **Estimated Improvements (Estimate):**
  - Mobile `4×` CPU scroll FPS on `/`: **`16.0 FPS` -> `~45–58 FPS`**.
  - Offscreen idle CPU waste (`2s` sample at editorial sections): **`532–675 ms` -> `< 15 ms`**.
  - Mobile menu / interaction rAF latency: **`425 ms` -> `< 60 ms`**.

### Phase 5: Backend & Database Optimization
- **Actions:** Scope `Cache-Control: no-store` strictly to `/api/admin/*` and `/api/auth/*`; serve `public, s-maxage=60, stale-while-revalidate=300` on `/api/public/bootstrap` and `/api/properties*`; add `compression()` middleware; remove full `Plot.find(...)` array from `/api/public/bootstrap`; rewrite `adminDashboardRoutes` `26` queries into `4` `$facet` aggregations + recent lists; replace sequential `.save()`/`findOneAndUpdate()` loops in `adminPropertyRoutes` with `Plot.bulkWrite()`; paginate `adminMediaRoutes` & stream `export.csv`; set `autoIndex: false` in prod; prune redundant indexes on `Properties`/`Plots` and add missing sort/TTL indexes (`Enquiries`, `SiteVisitRequests`, `ActivityLogs`).
- **Estimated Improvements (Estimate):**
  - Vercel edge-cached public API TTFB: **`~500 ms` -> `~20–60 ms`**.
  - Admin Dashboard latency: **`1,137 ms` -> `~220–350 ms`**.
  - Bulk plot sync (`100` plots): **`~7–9 s` -> `~150–250 ms`**.

### Phase 6: Mobile UX & Production / Security Hardening
- **Actions:** Increase mobile interactive targets (`Toggle Menu`, HUD step buttons, `Explore Layout`, GIS mode toggles, footer links) to `>= 44×44 px` touch areas; enable tailored Content Security Policy in Helmet & add static security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) in `vercel.json`; replace the hardcoded seeded `.local` login placeholder (`AdminLoginPage.tsx:L106`) with generic text; back production rate limiters with persistent Redis/Upstash store; tighten JSON limit on non-GIS endpoints (`<= 4 MB` matching Vercel); add `.vercelignore` and clean untracked `.zip`/`.png` files from repo root.
- **Estimated Improvements (Estimate):** Zero mobile tap-target failures, hardened XSS/clickjacking protection on static edge routes, and reliable multi-instance brute-force protection.

---

## 17. Final Verification

### Strict Audit-Only Integrity Confirmation
- **No source code modified:** Tracked files in Git working tree have **0 modifications** (pre-existing untracked files observed at start remain untouched, plus this single deliverable `GRACE_SRK_WEBSITE_PERFORMANCE_AUDIT.md`).
- **No dependencies installed, upgraded, or removed:** `package.json` and `package-lock.json` untouched; `node_modules` unchanged.
- **No MongoDB data, collections, or indexes altered:** Primary Atlas inspections (`ping`, `listCollections`, `countDocuments`, `indexes`, `collStats`, `explain('executionStats')`, `find` projections) ran strictly read-only via the native `mongodb` driver; in-memory Express HTTP header inspection initialized the existing Mongoose connection once on `GET /api/health` + `/api/public/bootstrap` without any write operations. Re-verification of all 10 Atlas collections confirmed identical document counts and index definitions before and after testing.
- **No secrets exposed:** `.env` and `atlas-credentials.env` values (`MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `ADMIN_SEED_NAME`, `ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`) are excluded from logs and this report.

### Tests & Inspections Completed
1. **Static Workspace & Build Inspection:** Full file inventory across `src/` (`98` files), `server/` (`29` files), `public/` (`44` non-Cesium files), `dist/` (`422` files = `32.37 MB`), gzip size calculation via Node `zlib`, pixel dimension/format analysis via `sharp`, dead symbol & asset reference cross-checking, and `dist/assets/` secret/sourcemap scan.
2. **Dependency Vulnerability Audit:** `npm --prefix d:\Grace audit --json` across all `577` dependencies (`0` vulnerabilities).
3. **Read-Only MongoDB Atlas Audit (`grace_srk_db`):** Measured TCP/TLS/SCRAM connection latency, `ping`, `collStats`, `indexes()`, `explain('executionStats')` across 6 queries, 26-query dashboard benchmark, and `Media`/`Properties`/`WebsiteSettings` document inventory.
4. **Live Express 5 Header Verification:** Verified HTTP status, `Helmet` headers, `CORS`, `Cache-Control: no-store`, and absence of `Content-Encoding` on `/api/health`, `/api/auth/me`, `/api/public/bootstrap`, and 404 routes.
5. **Headless Chrome 159 CDP Performance, CWV, Animation & Responsive Audit:**
   - Desktop (`1920×1080`) cold loads across **9 routes** (`/`, `/properties`, `/properties/suburban-residential-development`, `/about`, `/contact`, `/join`, `/gallery`, `/land-development`, `/admin/login`).
   - Mobile (`390×844`, `4×` CPU throttle + `10 Mbps` Fast 4G) cold loads across **6 routes**.
   - Idle FPS, scroll-scrubbed FPS (`0 -> 2800 px`), offscreen hidden WebGL CPU duration, `EventTiming` / rAF click responsiveness, CLS attribution inspection, and `prefers-reduced-motion: reduce` verification.
   - **42-cell responsive matrix** testing horizontal overflow, touch target sizes `< 40 px`, and oversized image ratios across `360×800`, `390×844`, `414×896`, `768×1024`, `1366×768`, and `1920×1080`.

### Tests Not Completed / Unavailable
- **Google Lighthouse CLI Score & Speed Index (`<= 3.4 s` target):** Not run because `lighthouse` is not installed and Audit-Only constraints prohibit package installation.
- **External Production Vercel Edge Telemetry:** Not run against an external hosted URL; production network metrics combine real MongoDB Atlas RTT with local `dist/` HTTP measurements.
- **Authenticated Admin Interactive UI Render Tracing (`/admin/dashboard`, `/admin/plots` UI):** Audited at the bundle, API query (`1,137 ms`), and backend code levels rather than interactive authenticated login browsing.
- **Live Cloudinary CDN Header Latency:** `Media` DB currently stores `0` Cloudinary URLs (`11` seeded local `/assets/` & `/images/` records with `publicId: null`), so live Cloudinary edge `HEAD` timing was inapplicable.

**Generated Audit Report Location:**  
`d:\Grace\GRACE_SRK_WEBSITE_PERFORMANCE_AUDIT.md`
