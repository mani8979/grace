import {
  Plus,
  Minus,
  Layers,
  Ruler,
  Columns2,
  Printer,
  RotateCcw,
  Maximize2,
  Minimize2,
  Compass,
  Eye,
} from 'lucide-react';
import { MapViewMode } from '../context/SharedMapState';

interface MapToolbarProps {
  isAdmin?: boolean;
  appMode: MapViewMode;
  isNearPropertyScale?: boolean;
  cesiumViewStyle?: string;
  onToggleCameraStyle: () => void;
  onToggleSplitView: () => void;
  mapStyleMode: string;
  onCycleMapStyle: () => void;
  isMeasuring: boolean;
  onToggleMeasure: () => void;
  onPrint: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onGlobeNavigate: () => void;
}

export function MapToolbar({
  isAdmin = false,
  appMode,
  isNearPropertyScale = false,
  cesiumViewStyle = 'oblique',
  onToggleCameraStyle,
  onToggleSplitView,
  mapStyleMode,
  onCycleMapStyle,
  isMeasuring,
  onToggleMeasure,
  onPrint,
  isFullscreen,
  onToggleFullscreen,
  onZoomIn,
  onZoomOut,
  onResetView,
  onGlobeNavigate,
}: MapToolbarProps) {
  return (
    <nav
      aria-label="Map Toolbar"
      onWheel={(e) => e.stopPropagation()}
      className="flex flex-col gap-1.5 pointer-events-auto"
    >
      <div className="flex flex-col bg-white/96 border border-[#E2E8EF] rounded-xl shadow-lg overflow-hidden">
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom In"
          aria-label="Zoom In"
          className="p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition border-b border-slate-200/70 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom Out"
          aria-label="Zoom Out"
          className="p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition border-b border-slate-200/70 cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onResetView}
          title="Center on Venture Property"
          aria-label="Reset View"
          className={`p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition cursor-pointer ${
            !isAdmin ? 'border-b border-slate-200/70' : ''
          }`}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        {!isAdmin && (
          <button
            type="button"
            onClick={onCycleMapStyle}
            title={`Map Style: ${mapStyleMode} (Click to switch)`}
            aria-label="Switch Map Style"
            className="p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition sm:hidden cursor-pointer"
          >
            <Layers className="w-4 h-4" />
          </button>
        )}
        {!isAdmin && isNearPropertyScale && appMode !== '2d' && (
          <button
            type="button"
            onClick={onToggleCameraStyle}
            title={
              cesiumViewStyle === 'topdown' ? 'Switch to Oblique 3D' : 'Top-Down Plan View'
            }
            aria-label="Toggle 3D Camera Angle"
            className={`p-2 sm:p-2.5 transition border-t border-slate-200/70 cursor-pointer ${
              cesiumViewStyle === 'topdown'
                ? 'bg-[#1264A0] text-white'
                : 'text-slate-700 hover:text-[#1264A0] hover:bg-sky-50'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>
        )}
      </div>

      {isAdmin && (
        <div className="flex flex-col bg-white/96 border border-[#E2E8EF] rounded-xl shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={onToggleSplitView}
            title={appMode === 'split' ? 'Full 2D Map' : 'Split View (2D Satellite + 3D Globe)'}
            aria-label="Toggle Split View"
            className={`p-2 sm:p-2.5 transition border-b border-slate-200/70 hidden md:flex items-center justify-center cursor-pointer ${
              appMode === 'split'
                ? 'bg-[#1264A0] text-white'
                : 'text-slate-700 hover:text-[#1264A0] hover:bg-sky-50'
            }`}
          >
            <Columns2 className="w-4 h-4" />
          </button>

          {isNearPropertyScale && appMode !== '2d' && (
            <button
              type="button"
              onClick={onToggleCameraStyle}
              title={
                cesiumViewStyle === 'topdown' ? 'Switch to Oblique 3D Globe' : 'Top-Down Plan View'
              }
              aria-label="Toggle 3D Camera Angle"
              className={`p-2 sm:p-2.5 transition border-b border-slate-200/70 cursor-pointer ${
                cesiumViewStyle === 'topdown'
                  ? 'bg-[#1264A0] text-white'
                  : 'text-slate-700 hover:text-[#1264A0] hover:bg-sky-50'
              }`}
            >
              <Eye className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onCycleMapStyle}
            title={`Map Style: ${mapStyleMode} (Click to cycle)`}
            aria-label="Switch Map Style"
            className="p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition border-b border-slate-200/70 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onGlobeNavigate}
            title="Step Geographical Scale (World -> India -> Property)"
            aria-label="Globe Scale Step"
            className="p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition border-b border-slate-200/70 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMeasure}
            title={isMeasuring ? 'Exit Measurement Tool' : 'Measure Geodesic Distance & Area'}
            aria-label="Toggle Measurement Tool"
            className={`p-2 sm:p-2.5 transition border-b border-slate-200/70 cursor-pointer ${
              isMeasuring
                ? 'bg-[#1264A0] text-white'
                : 'text-slate-700 hover:text-[#1264A0] hover:bg-sky-50'
            }`}
          >
            <Ruler className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrint}
            title="Print Map View"
            aria-label="Print Map"
            className="p-2 sm:p-2.5 text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
        aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
        className={`p-2 sm:p-2.5 bg-white/96 border border-[#E2E8EF] rounded-xl shadow-lg text-slate-700 hover:text-[#1264A0] hover:bg-sky-50 transition cursor-pointer ${
          !isAdmin ? 'hidden sm:flex items-center justify-center' : ''
        }`}
      >
        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
      </button>
    </nav>
  );
}
