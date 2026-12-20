import { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import type { HomeCorridorPin } from './homeJourneyConfig';

interface HomeLocationPinsOverlayProps {
  viewer: Cesium.Viewer | null;
  locations: HomeCorridorPin[];
  highlightedLocationId: string;
  visible: boolean;
  onHoverLocation: (id: string) => void;
  onSelectLocation: (loc: HomeCorridorPin) => void;
}

export function HomeLocationPinsOverlay({
  viewer,
  locations,
  highlightedLocationId,
  visible,
  onHoverLocation,
  onSelectLocation,
}: HomeLocationPinsOverlayProps) {
  const pinRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const pillRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const stemRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const placementRefs = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !visible || !locations.length) return;

    const worldPositions = locations.map((loc) =>
      Cesium.Cartesian3.fromDegrees(loc.longitude, loc.latitude, 0)
    );
    const scratchWin = new Cesium.Cartesian2();

    let cachedW = viewer.scene.canvas.clientWidth || window.innerWidth;
    let cachedH = viewer.scene.canvas.clientHeight || window.innerHeight;
    // Measure pill dimensions once cleanly and refresh only on resize or location list change
    const measuredDims = new Map<string, { w: number; h: number }>();
    const measurePills = () => {
      measuredDims.clear();
      locations.forEach((loc) => {
        const pill = pillRefs.current[loc.id];
        if (!pill) return;
        const w = pill.offsetWidth;
        const h = pill.offsetHeight;
        if (w > 0 && h > 0) {
          measuredDims.set(loc.id, { w, h });
        }
      });
    };

    const ro = new ResizeObserver(() => {
      if (viewer.isDestroyed()) return;
      cachedW = viewer.scene.canvas.clientWidth || window.innerWidth;
      cachedH = viewer.scene.canvas.clientHeight || window.innerHeight;
      measurePills();
    });
    ro.observe(viewer.scene.canvas);
    measurePills();

    interface ScreenBox {
      left: number;
      right: number;
      top: number;
      bottom: number;
    }

    const boxesOverlap = (a: ScreenBox, b: ScreenBox) =>
      a.left - 8 < b.right && a.right + 8 > b.left && a.top - 6 < b.bottom && a.bottom + 6 > b.top;

    const updatePositions = () => {
      if (viewer.isDestroyed()) return;
      const scene = viewer.scene;
      if (scene.mode === Cesium.SceneMode.MORPHING) return;

      const width = cachedW;
      const height = cachedH;
      const occluder =
        scene.mode === Cesium.SceneMode.SCENE3D
          ? new Cesium.EllipsoidalOccluder(Cesium.Ellipsoid.WGS84, viewer.camera.positionWC)
          : null;

      if (measuredDims.size < locations.length) {
        measurePills();
      }

      const topSafe = 68;
      const bottomSafe = width < 640 ? 128 : 94;
      const placedBoxes: ScreenBox[] = [];

      locations.forEach((loc, idx) => {
        const el = pinRefs.current[loc.id];
        const btn = buttonRefs.current[loc.id];
        const stem = stemRefs.current[loc.id];
        if (!el || !btn || !stem) return;

        const worldPos = worldPositions[idx];
        if (occluder && !occluder.isPointVisible(worldPos)) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const win = Cesium.SceneTransforms.worldToWindowCoordinates(scene, worldPos, scratchWin);
        if (
          !Cesium.defined(win) ||
          !Number.isFinite(win.x) ||
          !Number.isFinite(win.y) ||
          win.x < -80 ||
          win.x > width + 80 ||
          win.y < -40 ||
          win.y > height + 80
        ) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const dims = measuredDims.get(loc.id) ?? {
          w: width < 640 ? 164 : 196,
          h: width < 640 ? 30 : 34,
        };
        const halfW = dims.w * 0.5;
        const pillH = dims.h;
        const dotRadius = 6;

        const makeBox = (dir: 'up' | 'down', stemPx: number): ScreenBox =>
          dir === 'up'
            ? {
                left: win.x - halfW,
                right: win.x + halfW,
                top: win.y - dotRadius - stemPx - pillH,
                bottom: win.y - dotRadius - stemPx,
              }
            : {
                left: win.x - halfW,
                right: win.x + halfW,
                top: win.y + dotRadius + stemPx,
                bottom: win.y + dotRadius + stemPx + pillH,
              };

        const candidates: Array<{ dir: 'up' | 'down'; stemPx: number; key: string }> = [
          { dir: 'up', stemPx: 14, key: 'up:14' },
          { dir: 'down', stemPx: 14, key: 'down:14' },
          { dir: 'up', stemPx: 54, key: 'up:54' },
          { dir: 'down', stemPx: 54, key: 'down:54' },
        ];

        let chosen = candidates[0];
        let chosenBox = makeBox(chosen.dir, chosen.stemPx);

        for (const cand of candidates) {
          const box = makeBox(cand.dir, cand.stemPx);
          const insideY = box.top >= topSafe && box.bottom <= height - bottomSafe;
          const overlaps = placedBoxes.some((placed) => boxesOverlap(box, placed));
          if (insideY && !overlaps) {
            chosen = cand;
            chosenBox = box;
            break;
          }
        }

        // If all bounded slots overlapped, still pick non-overlapping slot preferring alternating up/down
        if (placedBoxes.some((placed) => boxesOverlap(chosenBox, placed))) {
          for (const cand of candidates) {
            const box = makeBox(cand.dir, cand.stemPx);
            if (!placedBoxes.some((placed) => boxesOverlap(box, placed))) {
              chosen = cand;
              chosenBox = box;
              break;
            }
          }
        }

        placedBoxes.push(chosenBox);

        if (placementRefs.current[loc.id] !== chosen.key) {
          placementRefs.current[loc.id] = chosen.key;
          btn.dataset.placement = chosen.dir;
          btn.style.flexDirection = chosen.dir === 'down' ? 'column-reverse' : 'column';
          btn.style.transform =
            chosen.dir === 'down' ? 'translate(-50%, -6px)' : 'translate(-50%, calc(-100% + 6px))';
          stem.style.height = `${chosen.stemPx}px`;
        }

        el.style.transform = `translate3d(${win.x.toFixed(1)}px, ${win.y.toFixed(1)}px, 0)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      });
    };

    updatePositions();
    const removePostRender = viewer.scene.postRender.addEventListener(updatePositions);

    return () => {
      ro.disconnect();
      if (typeof removePostRender === 'function') removePostRender();
    };
  }, [viewer, locations, visible]);

  if (!visible || !locations.length) return null;

  return (
    <div
      role="region"
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      aria-label="Interactive Project Locations"
    >
      {locations.map((loc) => {
        const isHighlighted = highlightedLocationId === loc.id;
        return (
          <div
            key={loc.id}
            ref={(el) => {
              pinRefs.current[loc.id] = el;
            }}
            style={{
              left: 0,
              top: 0,
              opacity: 0,
              position: 'absolute',
              willChange: 'transform, opacity',
              zIndex: isHighlighted ? 20 : 12,
            }}
          >
            <button
              ref={(el) => {
                buttonRefs.current[loc.id] = el;
              }}
              type="button"
              data-placement="up"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLocation(loc);
              }}
              onMouseEnter={() => onHoverLocation(loc.id)}
              onFocus={() => onHoverLocation(loc.id)}
              title={`Load ${loc.ventureTitle} (${loc.name})`}
              aria-label={`${loc.code} ${loc.name} — Click to load property`}
              style={{
                flexDirection: 'column',
                transform: 'translate(-50%, calc(-100% + 6px))',
              }}
              className="group flex items-center focus:outline-none"
            >
              {/* Floating Numbered Location Pill */}
              <span
                ref={(el) => {
                  pillRefs.current[loc.id] = el;
                }}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-left transition-all duration-200 sm:px-2.5 sm:py-1.5 ${
                  isHighlighted
                    ? 'scale-[1.03] border-[#38BDF8] bg-[#0B6AB0] text-white shadow-[0_10px_28px_rgba(11,106,176,0.58)]'
                    : 'border-white/90 bg-white/95 text-[#0F172A] shadow-[0_8px_22px_rgba(0,0,0,0.45)] group-hover:scale-[1.03] group-hover:border-[#38BDF8] group-hover:bg-[#0B6AB0] group-hover:text-white'
                }`}
              >
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none transition-colors sm:text-xs ${
                    isHighlighted
                      ? 'bg-[#06284D] text-[#E0F2FE]'
                      : 'bg-[#0B6AB0] text-white group-hover:bg-[#06284D] group-hover:text-[#E0F2FE]'
                  }`}
                >
                  {loc.code}
                </span>
                <span className="whitespace-nowrap text-[11px] font-semibold tracking-tight sm:text-[13px]">
                  {loc.name}
                </span>
                {loc.badgeDot && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      isHighlighted
                        ? 'bg-[#7DD3FC]'
                        : 'bg-[#22D3EE] group-hover:bg-[#7DD3FC]'
                    }`}
                  />
                )}
              </span>

              {/* Vertical Connector Tick */}
              <span
                ref={(el) => {
                  stemRefs.current[loc.id] = el;
                }}
                style={{ height: '14px' }}
                className={`w-[1.5px] transition-colors ${
                  isHighlighted ? 'bg-[#7DD3FC]' : 'bg-white/90 group-hover:bg-[#7DD3FC]'
                }`}
              />

              {/* Ground Anchor Pin Dot */}
              <span className="relative flex h-3 w-3 items-center justify-center">
                {isHighlighted && (
                  <span className="absolute h-6 w-6 animate-pulse rounded-full bg-[#38BDF8]/35" />
                )}
                <span
                  className={`relative h-3 w-3 rounded-full border-[1.5px] border-white shadow ${
                    isHighlighted ? 'bg-[#06B6D4]' : 'bg-[#0B6AB0] group-hover:bg-[#06B6D4]'
                  }`}
                />
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
