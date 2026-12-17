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

  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !visible || !locations.length) return;

    const worldPositions = locations.map((loc) =>
      Cesium.Cartesian3.fromDegrees(loc.longitude, loc.latitude, 0)
    );
    const scratchWin = new Cesium.Cartesian2();

    let cachedW = viewer.scene.canvas.clientWidth || window.innerWidth;
    let cachedH = viewer.scene.canvas.clientHeight || window.innerHeight;
    const ro = new ResizeObserver(() => {
      if (viewer.isDestroyed()) return;
      cachedW = viewer.scene.canvas.clientWidth || window.innerWidth;
      cachedH = viewer.scene.canvas.clientHeight || window.innerHeight;
    });
    ro.observe(viewer.scene.canvas);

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

      locations.forEach((loc, idx) => {
        const el = pinRefs.current[loc.id];
        if (!el) return;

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
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectLocation(loc);
              }}
              onMouseEnter={() => onHoverLocation(loc.id)}
              onFocus={() => onHoverLocation(loc.id)}
              title={`Load ${loc.ventureTitle} (${loc.name})`}
              aria-label={`${loc.code} ${loc.name} — Click to load property`}
              style={{ transform: 'translate(-50%, calc(-100% + 6px))' }}
              className="group flex flex-col items-center focus:outline-none"
            >
              {/* Floating Numbered Location Pill */}
              <span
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
                className={`h-3 w-[1.5px] transition-colors ${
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
