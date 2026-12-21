import { useState } from 'react';
import { ChevronDown, ChevronUp, CheckCircle2, AlertTriangle } from 'lucide-react';
import { resolveStatusColorMap } from '../mapConfig';
import { VentureValidationResult } from '../types';

export function MapLegend({
  validation = null,
  showValidation = true,
  statusColors = null,
}: {
  validation?: VentureValidationResult | null;
  showValidation?: boolean;
  statusColors?: Record<string, string> | null;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const palette = resolveStatusColorMap(statusColors);
  const LEGEND_ITEMS = [
    { label: 'Available', color: palette.available },
    { label: 'Booked', color: palette.booked },
    { label: 'Reserved', color: palette.reserved },
    { label: 'Sold', color: palette.sold },
    { label: 'Registered', color: palette.registered },
    { label: 'Selected', color: palette.selected },
  ];

  const counts = validation?.counts;
  const isValid = validation ? validation.isValid : true;

  return (
    <div
      onWheel={(e) => e.stopPropagation()}
      className="bg-white/97 border border-[#E2E8EF] rounded-xl shadow-lg pointer-events-auto max-w-[290px] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 transition cursor-pointer"
      >
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
          Plot Color Legend
        </span>
        {collapsed ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
        )}
      </button>

      {!collapsed && (
        <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
            {LEGEND_ITEMS.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-[3px] border border-slate-700/45 shrink-0 shadow-2xs"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-[11px] font-medium text-slate-700">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="pt-1.5 border-t border-slate-100 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs border-2 border-amber-500 bg-amber-100 inline-block" />
              ★ Offer Plot
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
              Park / Open Space
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#181C22] inline-block" />
              Internal Roads
            </span>
          </div>

          {showValidation && validation && counts && counts.totalPlots > 0 && (
            <div
              data-testid="gis-validation-summary"
              className={`rounded-lg border px-2.5 py-1.5 text-[10px] leading-snug flex items-start gap-1.5 ${
                isValid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              {isValid ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold">
                  GIS Validation: {counts.validPlots}/{counts.totalPlots} Valid Plots
                </div>
                <div>
                  Plot-Road: {validation.plotRoadIntersections.length} • Plot-Plot:{' '}
                  {validation.plotPlotIntersections.length} • Outside:{' '}
                  {validation.outsideBoundaryPlots.length}
                </div>
                {validation.plotRoadIntersections.length > 0 && (
                  <div className="mt-0.5 text-[9.5px] font-semibold">
                    Road hits:{' '}
                    {validation.plotRoadIntersections
                      .map((h) => `${h.plotNumber} (${h.areaSqM}m²)`)
                      .join(', ')}
                  </div>
                )}
                {(validation.duplicatePlotIds.length > 0 ||
                  validation.missingNumbers.length > 0 ||
                  validation.outOfBoundsPlots.length > 0 ||
                  validation.missingMetadataPlots.length > 0) && (
                  <div className="mt-0.5 text-[9.5px] opacity-90">
                    Dup IDs: {validation.duplicatePlotIds.length} • Gaps:{' '}
                    {validation.missingNumbers.length} • Bounds:{' '}
                    {validation.outOfBoundsPlots.length} • Meta:{' '}
                    {validation.missingMetadataPlots.length}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
