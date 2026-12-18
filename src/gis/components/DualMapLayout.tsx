import { lazy, Suspense, useEffect, useState } from 'react';
import { useSharedMapState } from '../context/SharedMapState';
import { GisPlot, LocalBounds, VenturePark, VentureRoad } from '../types';
import { isMobileScreenWidth } from '../utils/mobilePerf';
const MapLibreMap = lazy(() => import('./MapLibreMap'));
const CesiumGlobe = lazy(() => import('./CesiumGlobe'));

interface DualMapLayoutProps {
  plots: GisPlot[];
  roads: VentureRoad[];
  parks: VenturePark[];
  boundaryPolygon?: number[][][] | null;
  ventureBounds: LocalBounds | null;
  layoutObjects: any;
  anchoredLayoutGeoJSON: any;
  selectedPlotNumber: string | null;
  hoveredPlotNumber: string | null;
  matchingPlotSet: Set<string> | null;
  isFilterActive: boolean;
  measureMode?: 'distance' | 'area' | null;
  measurePointsGeo?: [number, number][];
  onAddMeasureGeoPoint?: (pt: [number, number]) => void;
  debugOverlay?: boolean;
  calibrationPickActive?: boolean;
  onPickCalibrationPoint?: (pt: { lng: number; lat: number }) => void;
  onSelectPlot?: (plotNumber: string) => void;
  onHoverPlot?: (plotNumber: string | null) => void;
}

export default function DualMapLayout({
  plots,
  roads,
  parks,
  boundaryPolygon = null,
  ventureBounds,
  layoutObjects,
  anchoredLayoutGeoJSON,
  selectedPlotNumber,
  hoveredPlotNumber,
  matchingPlotSet,
  isFilterActive,
  measureMode = null,
  measurePointsGeo = [],
  onAddMeasureGeoPoint,
  debugOverlay = false,
  calibrationPickActive = false,
  onPickCalibrationPoint,
  onSelectPlot,
  onHoverPlot,
}: DualMapLayoutProps) {
  const { appMode, mobilePanel } = useSharedMapState();

  const [isMobileScreen, setIsMobileScreen] = useState(isMobileScreenWidth);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileScreen(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const activeMobileMode =
    appMode === '3d' || (appMode === 'split' && mobilePanel === '3d') ? '3d' : '2d';
  const isSplitDesktop = !isMobileScreen && appMode === 'split';
  const isLeftVisible = isMobileScreen
    ? activeMobileMode === '2d'
    : appMode === '2d' || appMode === 'split';
  const isRightVisible = isMobileScreen
    ? activeMobileMode === '3d'
    : appMode === '3d' || appMode === 'split';

  const [hasMounted2D, setHasMounted2D] = useState(isLeftVisible);
  const [hasMounted3D, setHasMounted3D] = useState(isRightVisible);

  useEffect(() => {
    if (isLeftVisible) setHasMounted2D(true);
  }, [isLeftVisible]);

  useEffect(() => {
    if (isRightVisible) setHasMounted3D(true);
  }, [isRightVisible]);

  const leftSectionClass = isLeftVisible
    ? isSplitDesktop
      ? 'flex w-full md:w-1/2 border-b md:border-b-0 md:border-r border-[#20B7D5]/35'
      : 'flex w-full'
    : 'hidden';
  const rightSectionClass = isRightVisible
    ? isSplitDesktop
      ? 'flex w-full md:w-1/2'
      : 'flex w-full'
    : 'hidden';

  return (
    <div className="relative flex h-full w-full flex-col md:flex-row overflow-hidden bg-slate-950">
      <section
        aria-label="2D Satellite Map Panel"
        className={`relative h-full min-h-0 overflow-hidden ${leftSectionClass}`}
      >
        {hasMounted2D && (
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-slate-950 text-white text-xs">
                Loading 2D Satellite Map...
              </div>
            }
          >
            <MapLibreMap
              plots={plots}
              anchoredLayoutGeoJSON={anchoredLayoutGeoJSON}
              selectedPlotNumber={selectedPlotNumber}
              hoveredPlotNumber={hoveredPlotNumber}
              matchingPlotSet={matchingPlotSet}
              isFilterActive={isFilterActive}
              measureMode={measureMode}
              measurePoints={measurePointsGeo}
              onAddMeasurePoint={onAddMeasureGeoPoint}
              debugOverlay={debugOverlay}
              calibrationPickActive={calibrationPickActive}
              onPickCalibrationPoint={onPickCalibrationPoint}
              onSelectPlot={onSelectPlot}
              onHoverPlot={onHoverPlot}
              isVisible={isLeftVisible}
            />
          </Suspense>
        )}
      </section>

      <section
        aria-label="3D Globe Panel"
        className={`relative h-full min-h-0 overflow-hidden ${rightSectionClass}`}
      >
        {hasMounted3D && (
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-slate-950 text-white text-xs">
                Loading 3D Venture Engine...
              </div>
            }
          >
            <CesiumGlobe
              plots={plots}
              roads={roads}
              parks={parks}
              boundaryPolygon={boundaryPolygon}
              ventureBounds={ventureBounds}
              layoutObjects={layoutObjects}
              selectedPlotNumber={selectedPlotNumber}
              hoveredPlotNumber={hoveredPlotNumber}
              matchingPlotSet={matchingPlotSet}
              isFilterActive={isFilterActive}
              debugOverlay={debugOverlay}
              onSelectPlot={onSelectPlot}
              onHoverPlot={onHoverPlot}
              isVisible={isRightVisible}
            />
          </Suspense>
        )}
      </section>
    </div>
  );
}
