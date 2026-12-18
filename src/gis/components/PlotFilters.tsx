import { ArrowUpDown, Filter, MapPin, Tag } from 'lucide-react';
import { GisPlot } from '../types';
import { formatINRCompact, getStatusMeta } from '../utils/formatters';
import { GisPlotStatistics } from './PlotStatistics';

const STATUS_OPTIONS = [
  { key: 'all', label: 'All Plots' },
  { key: 'available', label: 'Available' },
  { key: 'booked', label: 'Booked' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'sold', label: 'Sold' },
  { key: 'registered', label: 'Registered' },
];

const SORT_OPTIONS = [
  { key: 'plotNumber', label: 'Plot Number (A–Z)' },
  { key: 'priceAsc', label: 'Price: Lowest First' },
  { key: 'priceDesc', label: 'Price: Highest First' },
  { key: 'areaDesc', label: 'Area: Largest First' },
  { key: 'areaAsc', label: 'Area: Smallest First' },
];

export function PlotFilters({
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
  filteredPlots,
  selectedPlotNumber,
  onSelectAndFocusPlot,
  statistics,
  offerCount = 0,
}: {
  statusFilter: string;
  onStatusChange: (status: string) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  filteredPlots: GisPlot[];
  selectedPlotNumber: string | null;
  onSelectAndFocusPlot: (plot: GisPlot) => void;
  statistics: GisPlotStatistics;
  offerCount?: number;
}) {
  const getCount = (key: string): number => {
    if (key === 'all') return statistics.total;
    return (statistics as unknown as Record<string, number>)[key] ?? 0;
  };

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
          <Filter className="w-3 h-3 text-[#1264A0]" />
          <span>Filter Status</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_OPTIONS.map((opt) => {
            const active = statusFilter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onStatusChange(opt.key)}
                className={`admin-num px-2.5 py-1 rounded-full text-[11px] font-semibold transition border cursor-pointer ${
                  active
                    ? 'bg-[#1264A0] text-white border-[#1264A0] shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-[#1264A0]/50 hover:text-[#1264A0]'
                }`}
              >
                {opt.label} ({getCount(opt.key)})
              </button>
            );
          })}
          {offerCount > 0 && (
            <button
              type="button"
              onClick={() => onStatusChange(statusFilter === 'offer' ? 'all' : 'offer')}
              className={`admin-num inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition border cursor-pointer ${
                statusFilter === 'offer'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
              }`}
            >
              <Tag className="w-3 h-3" />
              Offers ({offerCount})
            </button>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="plot-sort-select"
          className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
        >
          <ArrowUpDown className="w-3 h-3 text-[#1264A0]" />
          <span>Sort Plots</span>
        </label>
        <select
          id="plot-sort-select"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1264A0]/25 focus:border-[#1264A0]"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
          <span>Matching Plots</span>
          <span className="admin-num text-[#1264A0]">{filteredPlots.length} shown</span>
        </div>
        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
          {filteredPlots.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No plots match your filters.
            </div>
          ) : (
            filteredPlots.map((plot) => {
              const meta = getStatusMeta(plot.status);
              const isSelected = plot.plotNumber === selectedPlotNumber;
              const hasOffer = Boolean(
                (plot.offerTag && plot.offerTag.trim()) ||
                  (plot.offerDetails && plot.offerDetails.trim())
              );
              return (
                <button
                  key={plot.plotNumber}
                  type="button"
                  onClick={() => onSelectAndFocusPlot(plot)}
                  className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-[#1264A0] ring-1 ring-[#1264A0]/30'
                      : hasOffer
                      ? 'bg-amber-50/40 border-amber-200 hover:border-amber-400 hover:bg-amber-50/70'
                      : 'bg-white border-slate-200/80 hover:border-[#1264A0]/40 hover:bg-[#F7F9FB]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: isSelected ? '#00B0FF' : meta.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {plot.plotNumber}
                        </span>
                        {hasOffer && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-amber-100 border border-amber-300 text-[9px] font-bold text-amber-900 shrink-0 max-w-[110px] truncate">
                            <Tag className="w-2.5 h-2.5 shrink-0" />
                            {plot.offerTag || 'Offer'}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {plot.areaSqYards} {plot.unit || 'Sq. Yds'} • {plot.facing}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="admin-num text-[11px] font-bold text-[#1264A0]">
                      {formatINRCompact(plot.priceINR)}
                    </span>
                    <MapPin className="w-3 h-3 text-slate-400" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
