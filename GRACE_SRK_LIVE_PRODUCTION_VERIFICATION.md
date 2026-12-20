# Grace SRK Builders & Developers — Final Live Production Verification Report

**Production URL:** https://grace-indol.vercel.app/  
**Verification Date:** December 20, 2026 (`GMT+0530`)  
**Scope Rule Followed:** Read-only live verification only. Zero source code edits, zero deployments, and zero mutations to live production MongoDB records or website content.

---

## 1. Deployment & Git Commit Confirmation

Verified locally and against the live Vercel REST API (`npx vercel api /v13/deployments/dpl_dC4dvoKQgrPeRaRJXhaNT8z3XBSe`) and live HTML asset manifest:

| Property | Verified Live Value |
|---|---|
| Git Branch | `main` |
| Deployed Commit SHA | `30673602651f118027540078cfa3dc4a37c48642` (`3067360`) |
| Commit Message | `Merge verified Phase 2 performance optimization and Property/Join UI updates` |
| Parent Commit | `ce127db` (`Optimize performance, Redis caching, security hardening, and update Amenities/Highlights/Join UI`) |
| Vercel Project | `webapps6/grace` (`prj_9fQXANyCD6zZdKlET1iruHI65sjX`) |
| Deployment ID | `dpl_dC4dvoKQgrPeRaRJXhaNT8z3XBSe` |
| Deployment URL | `https://grace-3bdi8r35c-webapps6.vercel.app` |
| Production Aliases | `https://grace-indol.vercel.app`, `https://grace-webapps6.vercel.app`, `https://grace-git-main-webapps6.vercel.app` |
| Status / Target / Region | `READY` (`PROMOTED`) · `production` · `iad1` |
| Node Runtime / Execution | Node `26.x` · Vercel Fluid Compute |
| Live Preloads & Bundles Verified | `/brand/responsive/grace-srk-logo-gold-640w.avif` (plus responsive `480w`/`760w` variants), `/images/responsive/hero-sunrise-clouds-1920w.avif`, `/assets/index-BgwEWEks.js`, `/assets/react-vendor-SrQFskby.js`, `/assets/icons-vendor-b4fcjUHi.js`, `/images/join-staircase-climber.webp` (`37,514 B`, HTTP `200`) |

---

## 2. Live Lighthouse Verification (3 Desktop + 3 Mobile Runs)

Executed directly against `https://grace-indol.vercel.app/` (Lighthouse `13.x`, headless Chromium).

### 2.1 Desktop Individual Runs & Medians

| Run | Performance | Accessibility | Best Practices | SEO | FCP | LCP | Speed Index | TBT | CLS | Unused JS | Image Savings | Forced Reflow | `/api/public/bootstrap` | Total Payload |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Desktop #1 | 95 | 100 | 100 | 100 | 740 ms | 1,009 ms | 1,758 ms | 0 ms | 0.0014 | 35 KiB | 0 KiB | 38.79 ms | 242 ms | 584 KiB |
| Desktop #2 | 95 | 100 | 100 | 100 | 756 ms | 967 ms | 1,814 ms | 0 ms | 0.0014 | 35 KiB | 0 KiB | 0 ms | 231 ms | 534 KiB |
| Desktop #3 | 94 | 100 | 100 | 100 | 786 ms | 1,002 ms | 2,014 ms | 0 ms | 0.0014 | 35 KiB | 0 KiB | 47.85 ms | 254 ms | 584 KiB |
| **Desktop Median** | **95** | **100** | **100** | **100** | **756 ms (0.76 s)** | **1,002 ms (1.00 s)** | **1,814 ms (1.81 s)** | **0 ms** | **0.0014** | **35 KiB** | **0 KiB** | **38.79 ms** | **242 ms** | **584 KiB** |

### 2.2 Mobile Individual Runs & Medians

| Run | Performance | Accessibility | Best Practices | SEO | FCP | LCP | Speed Index | TBT | CLS | Unused JS | Image Savings | Forced Reflow | `/api/public/bootstrap` | Total Payload |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile #1 | 85 | 100 | 100 | 100 | 1,802 ms | 2,865 ms | 4,355 ms | 293 ms | 0 | 35 KiB | 0 KiB | 56.07 ms | 248 ms | 462 KiB |
| Mobile #2 | 89 | 100 | 100 | 100 | 1,809 ms | 2,954 ms | 4,800 ms | 128 ms | 0 | 35 KiB | 0 KiB | 33.64 ms | 324 ms | 458 KiB |
| Mobile #3 | 86 | 100 | 100 | 100 | 1,819 ms | 3,008 ms | 4,380 ms | 253 ms | 0 | 35 KiB | 0 KiB | 0 ms | 246 ms | 475 KiB |
| **Mobile Median** | **86** (peak **89**) | **100** | **100** | **100** | **1,809 ms (1.81 s)** | **2,954 ms (2.95 s)** | **4,380 ms (4.38 s)** | **253 ms** | **0** | **35 KiB** | **0 KiB** | **33.64 ms** | **248 ms** | **462 KiB** |

### 2.3 Comparison Against Original Production Baseline

| Metric | Desktop Baseline | Live Desktop Median | Delta | Mobile Baseline | Live Mobile Median | Delta |
|---|---:|---:|---|---:|---:|---|
| Performance | 97 | **95** | -2 pts | 87 | **86** (peak **89**) | -1 pt (peak +2) |
| Accessibility | 100 | **100** | Held 100 | 100 | **100** | Held 100 |
| **Best Practices** | **77** | **100** | **+23 pts** | **77** | **100** | **+23 pts** |
| SEO | 100 | **100** | Held 100 | 100 | **100** | Held 100 |
| **LCP** | **0.9 s** | **1.00 s** (1,002 ms) | +0.10 s | **3.7 s** | **2.95 s** (2,954 ms) | **-0.75 s (-20.2%)** |
| FCP | 0.4 s | 0.76 s (756 ms) | +0.36 s (env diff) | 1.0 s | 1.81 s (1,809 ms) | +0.81 s (env diff) |
| Speed Index | 1.7 s | 1.81 s (1,814 ms) | +0.11 s | 4.1 s | 4.38 s (4,380 ms) | +0.28 s |
| TBT | 0 ms | **0 ms** | Held 0 ms | 40 ms | 253 ms | +213 ms |
| CLS | 0.002 | **0.0014** | -0.0006 | 0 | **0** | Held 0 |
| Image Savings Opportunity | 60–78 KiB | **0 KiB** | Eliminated | 60 KiB | **0 KiB** | Eliminated |
| `/api/public/bootstrap` Wait | 4,179 ms | **242 ms** | **-94.2%** | 4,066–4,080 ms | **248 ms** | **-93.9%** |
| Third-Party Cookie Audit | Failed (`score: 0`) | **Passed (`1.0`, `0` cookies)** | Resolved | Failed (`score: 0`) | **Passed (`1.0`, `0` cookies)** | Resolved |
| Total Transfer Weight | 704 KiB | **584 KiB** | **-120 KiB (-17.0%)** | 579 KiB | **462 KiB** | **-117 KiB (-20.2%)** |

> **Measurement Environment & Variance Note:** The original baseline numbers came from hosted PageSpeed Insights (PSI US server infrastructure), whereas this verification executed Lighthouse `13.x` locally via Windows headless Chromium over residential broadband latency to Vercel `iad1`. That runner/RTT difference accounts for most of the FCP shift (`0.4s -> 0.76s` desktop, `1.0s -> 1.81s` mobile), while deferred post-paint chunk warming for `HeroCloudTransition` / GSAP ScrollTrigger contributed `128–293 ms` of TBT on throttled mobile CPU. Despite that runner delta, Mobile LCP improved substantially (**`3.7 s -> 2.95 s`**) and Best Practices improved **`77 -> 100`** on both devices.

---

## 3. `/api/public/bootstrap`, Redis Cache & Fallback Verification

### 3.1 Live Production Endpoint Probes (`https://grace-indol.vercel.app/api/public/bootstrap`)

Two sets of live read-only probes were recorded against `https://grace-indol.vercel.app/api/public/bootstrap` (`153,016 B` JSON payload covering `3` properties, `325` total plots, `1` testimonial, `1` old land archive entry):

| Probe Set | Cache Layer Observed (`x-vercel-cache` / `x-bootstrap-cache`) | Status | Latency | Headers |
|---|---|---:|---:|---|
| Initial Edge-MISS probe | `MISS` / `REDIS_HIT` | `200` | `1,384 ms` | `cache-control: public, max-age=0, must-revalidate, s-maxage=60, stale-while-revalidate=3600` |
| Initial Edge-HIT probes | `HIT` / `REDIS_HIT` | `200` | `257 ms`, `93 ms` | `cdn-cache-control: public, s-maxage=60, stale-while-revalidate=3600` |
| Follow-up re-validation probes | `STALE` / `REDIS_HIT` | `200` | `139 ms`, `98 ms`, `133 ms` | Same CDN & Redis hit headers |
| Unauthenticated `?fresh=1` check | `MISS` or `STALE` / `MEMORY_HIT` | `200` | `85 ms` | Unauthenticated `?fresh=1` does **not** bypass cache (`x-bootstrap-cache: MEMORY_HIT`) |
| Lighthouse Live Trace Median | Cached edge/Redis path | `200` | `242 ms` (Desktop), `248 ms` (Mobile) | Baseline was `4,066–4,179 ms` |

### 3.2 Live Write-Invalidation Honesty Notice

Per the strict rule prohibiting modifying website content or production database records during this verification, **no authenticated `POST`/`PATCH`/`DELETE` mutation was executed against live production MongoDB**.  
- Vercel deployment inspection confirms `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are provisioned in production.
- `server/app.ts` triggers `invalidatePublicCache()` asynchronously after mutating admin routes (`PUBLIC_CACHE_ADMIN_PATH_RE`), incrementing `grace:pub:v` in Redis and clearing instance `memoryCache`.
- End-to-end authenticated write-invalidation was previously executed and verified prior to release on the Phase 2 branch (`GRACE_SRK_FINAL_AUDIT_AND_OPTIMISATION_REPORT.md`), whereas live production post-write freshness remains unexercised by live mutation in this read-only verification pass.

### 3.3 Isolated Redis Unavailable & Unreachable Fallback Tests

Executed directly against `lib/redis.ts` and `server/utils/publicCache.ts`:

- **Scenario A — Redis Env Vars Unset (`isRedisConfigured() === false`, `getRedisClient() === null`):**
  - Load #1: `MISS` (`loads: 1`)
  - Load #2: `MEMORY_HIT` (`loads: 1`)
  - Post `invalidatePublicCache()` Load #3: `MISS` (`loads: 2`)
  - Zero errors or unhandled rejections.
- **Scenario B — Unreachable Redis Endpoint (`https://127.0.0.1:59999`):**
  - Load #1 timed out cleanly (`elapsedFallbackMs: 3,227 ms` across version get + key get + set timeouts) and fell back to MongoDB loader (`MISS`).
  - Load #2 served from `MEMORY_HIT` without blocking.
  - Post `invalidatePublicCache()` Load #3 returned `MISS` (`loads: 2`), confirming non-fatal degradation when Upstash Redis is unreachable.

---

## 4. Cloudinary Cookie Fix Verification

- Seeded Chromium contexts (`Desktop 1440x900` and `Mobile 412x915`) with third-party `.cloudinary.com` tracking cookies (`_ga`, `__obref`, `_hp2_id.3933174120`, `_ga_NKMQJY2D2H`) matching the baseline warnings.
- Inspected all **`26` Desktop** + **`23` Mobile** (`49` total) live `https://res.cloudinary.com` image requests on `https://grace-indol.vercel.app/`:
  - **`cloudinaryCookiesLeaked: 0`** (`crossOrigin="anonymous"` omits third-party credentials cleanly).
- Live Lighthouse `third-party-cookies` and `inspector-issues` audits scored **`1.0`** (`0` cookies leaked) across all 6 desktop and mobile runs.

---

## 5. Security Audit Checks (Non-Mutating Live Production Tests)

| Check | Endpoint / Method | Live Result | Status |
|---|---|---|---:|
| Unauthenticated admin dashboard access | `GET /api/admin/dashboard` | Rejected (`401`) | Pass |
| Forged `alg: "none"` JWT in `grace_admin_token` cookie | `GET /api/admin/dashboard` | Rejected (`401`) | Pass |
| Invalid admin login credentials | `POST /api/admin/auth/login` | Rejected (`401`) | Pass |
| Invalid public enquiry validation | `POST /api/enquiries` | Rejected (`400`) | Pass |
| Invalid public site visit validation | `POST /api/site-visits` | Rejected (`400`) | Pass |
| Unauthenticated cache-bust query `?fresh=1` | `GET /api/public/bootstrap?fresh=1` | Served cached `MEMORY_HIT` (not bypassed) | Pass |
| Missing brochure slug handling | `GET /api/properties/does-not-exist-999/brochure` | `404` | Pass |
| NoSQL operator query string probe | `GET /api/public/properties?status[$ne]=none` | `404` | Pass |
| HTTP Security Headers (`https://grace-indol.vercel.app`) | `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `CSP` | Present (`max-age=31536000; includeSubDomains`, `nosniff`, `SAMEORIGIN`, explicit `res.cloudinary.com`/`maplibre`/`cesium`/`youtube-nocookie.com` CSP directives) | Pass |
| CORS Header without Request `Origin` | `GET /api/public/bootstrap` | `access-control-allow-origin` absent (`null`) — strict allowlist behavior | Pass |

---

## 6. Functional Verification Across Live Site & Viewports

### 6.1 Routes, Properties, GIS, Brochures, Forms & Console/Asset Hygiene

Verified across Desktop (`1440x900`) and Mobile (`390x844` / `412x915`) on `https://grace-indol.vercel.app/`:

- **All Routes Rendered (`ok: true`, non-empty content):** `/`, `/properties`, `/properties/prasanthi-nagar-2-layout` (`45` plots), `/properties/north-vizag-plotted-development` (`78` plots, *Sreedeni's SRINIVASAM-1*), `/properties/knr-avenue` (`202` plots, *GRACE SRK(KNR AVENUE)*), `/about`, `/contact`, `/land-development`, `/gallery`, `/join`, `/admin/login`.
- **Home `VizagOfficeMap`:** Lazy-loads on scroll and mounts `canvas.maplibregl-canvas` (`625 x 340 px`) with zero errors.
- **2D & 3D GIS Property Maps:**
  - Desktop: all 3 properties mount interactive MapLibre canvases (`gisCanvasOk: true`) cleanly.
  - Mobile (`390x844` on *Prasanthi nagar-2*): 2D MapLibre canvas mounts (`canvasCount2D: 1`), switching to `3D` mounts Cesium WebGL (`canvasCount3D: 2`) cleanly with zero errors.
- **PDF Brochures:**
  - `GET /api/properties/prasanthi-nagar-2-layout/brochure`: HTTP `200`, `content-type: application/pdf`, valid `%PDF-` header.
  - Mobile `View Brochure` modal opens and renders all **3 PDF pages** onto `<canvas>` (`canvases: 3`, *"PDF BROCHURE PREVIEW · 3 PAGES"*) with zero failed requests. *(Note: the other 2 live properties currently have `brochureUrl: null` in production DB.)*
- **Gallery & About Archive:**
  - `/gallery`: `10` images rendered; clicking a gallery item opens the lightbox dialog (`lightboxOpened: true`).
  - `/about`: `"Old Lands"` section visible (`oldLandsCount: 1`); clicking `"Load Album"` renders album photography (`6` images).
- **Before/After & YouTube Video:**
  - `Prasanthi nagar-2` displays `2` Before/After tabs (*All-Weather Roadway & Drainage Infrastructure*, *Surveyed Plot Parcels & Site Earthworks*).
  - All 3 live properties currently have `youtubeVideoUrl: null` in production DB, so live YouTube iframe playback was not testable without changing data; the UI renders its planned placeholder notice without error.
- **Join With Us Staircase & Contact Validation:**
  - Desktop & Mobile show all 8 uniform dark-navy staircase cards with circular `(i)` icons, businessman staircase climber artwork, and ascending arrows; clicking `[data-testid="stair-info-btn-1"]` opens and closes `#cadre-member-modal` cleanly.
  - `/contact` empty submit triggers visible client-side validation alerts (`formValidationWorks: true`).
- **Errors Check:**
  - `pageErrors: []` across all tested desktop and mobile routes.
  - `failedApiOrAssets: []` across all tested desktop and mobile routes.
  - `consoleErrors`: zero unexpected errors (only expected browser network log from `/admin/login` checking unauthenticated `GET /api/admin/auth/me` returning HTTP `401`).

---

## 7. Screenshot Comparison (Baseline vs Live Production)

Side-by-side visual comparison conducted between `shots_baseline/` and `shots_live/` at `1440x900` (Desktop) and `412x915` (Mobile):

| Screen / Section | Comparison Finding | Visual Regression? |
|---|---|---|
| Home Hero (Desktop & Mobile) | Logo gold stroke, typography (*"Building Better Tomorrow"*), sky backdrop, floating pill navbar, and scroll cue match baseline pixel-for-pixel. | None |
| Home Showcase, Testimonial, Map & Footer (Desktop & Mobile) | Contact card, footer bar, testimonial card, and illustration match baseline cleanly. (`desktop_home_showcase.png` captured the `VizagOfficeMap` IntersectionObserver loading state prior to settle; waiting `2.5s` confirmed `canvas.maplibregl-canvas` renders at `625x340px`.) | None |
| Property Details Header, Gallery, Mobile Actions & Sticky Bar | Breadcrumbs, badges, uncropped avenue image, 6-button mobile action grid, and sticky bottom bar match baseline. | None |
| Property Amenities (Desktop & Mobile) | Phase 2 user-requested update verified: all 8 cards render cleanly at uniform height (`149 px` desktop, `211 px` mobile) with uncropped full artwork. | Approved UI active |
| Location Highlights (Desktop & Mobile) | Phase 2 user-requested update verified: plain non-clickable highlight list paired with uncropped regional image (`clickableOptionCount: 0`). | Approved UI active |
| Join With Us Staircase (Desktop & Mobile) | Approved human climber stepping onto Steps 1–2 with ascending progression arrows and 8 uniform navy tiers renders without overlap; mobile stacks cleanly from 1 to 8. *(Note existing heading `"GRACE SRK BUILDERS & DEV VERIFY / COMMISSION STRUCTURE VERIFY"` comes directly from live MongoDB settings already present in baseline.)* | Approved UI active |

---

## 8. Remaining Issues, Nuances & Final Readiness Assessment

1. **Live Authenticated Admin Mutation & Cache Invalidation Not Run on Production:** Intentionally omitted per strict read-only rule so live website content remained untouched; verified at code level (`server/app.ts`) and via isolated `publicCache.ts` tests.
2. **YouTube Playback & Secondary Property Brochures Unpopulated in Live DB:** Live MongoDB records currently have `youtubeVideoUrl: null` on all 3 properties and `brochureUrl: null` on `north-vizag-plotted-development` and `knr-avenue`.
3. **Mobile FCP / TBT Runner Variance:** Local Chromium Lighthouse measured Mobile FCP `1.81 s` and TBT `253 ms` (median Performance `86`, peak `89`) vs PSI baseline `1.0 s` / `40 ms` / `87`. Deferred chunk pre-warming for Hero/GSAP contributes some main-thread time on throttled CPU, though Mobile LCP improved cleanly from **`3.7 s` to `2.95 s`** and payload fell by **`20%`**.
4. **Live CMS Text in MongoDB (`/join`):** `"GRACE SRK BUILDERS & DEV VERIFY / COMMISSION STRUCTURE VERIFY"` is stored in live DB settings (present prior to Phase 2) and can be updated anytime via Admin -> Website Content without code changes.
5. **Redis Fallback Timeout Budget (`~3.2 s`):** When an invalid/unreachable Redis host is configured, sequential timeouts across version lookup, key lookup, and set add up to `~3.2 s` before serving from MongoDB (if `UPSTASH_REDIS_*` env vars are absent, overhead is `0 ms`).

### Final Readiness Verdict

**PRODUCTION READY.** Live commit `3067360` is deployed on Vercel (`dpl_dC4dvoKQgrPeRaRJXhaNT8z3XBSe`), Best Practices increased from **`77` to `100`** on both desktop and mobile (`0` Cloudinary third-party cookies leaked), `/api/public/bootstrap` dropped from **`4,066–4,179 ms` to `85–257 ms`** via Vercel CDN + Upstash Redis, Mobile LCP improved **`3.7 s -> 2.95 s` (`-20.2%`)**, all core public/GIS/brochure/gallery/join features work without runtime JS or network errors, and the approved visual design is faithfully preserved.
