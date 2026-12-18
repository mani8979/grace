import { useState, useRef, useEffect } from 'react';
import { Search, X, MapPin, Tag } from 'lucide-react';
import { GisPlot } from '../types';
import { formatINRCompact, getStatusMeta } from '../utils/formatters';

export function PlotSearch({
  searchQuery,
  onSearchChange,
  filteredPlots,
  onSelectAndFocusPlot,
}: {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  filteredPlots: GisPlot[];
  onSelectAndFocusPlot: (plot: GisPlot) => void;
}) {
  const [isFocused, setIsFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const showSuggestions = isFocused && searchQuery.trim().length > 0;
  const suggestions = filteredPlots.slice(0, 7);

  return (
    <div ref={wrapperRef} className="relative w-full pointer-events-auto">
      <div className="relative flex items-center bg-white border border-[#D4DDE7] rounded-lg focus-within:ring-2 focus-within:ring-[#1264A0]/25 focus-within:border-[#1264A0] transition">
        <Search className="w-4 h-4 text-[#1264A0] ml-3 shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onFocus={() => setIsFocused(true)}
          onChange={(e) => {
            onSearchChange(e.target.value);
            setIsFocused(true);
          }}
          placeholder="Search plot (e.g., A-101, East)…"
          aria-label="Search plot number"
          className="w-full bg-transparent px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="p-1 mr-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {showSuggestions && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E2E8EF] rounded-xl shadow-xl overflow-hidden z-40">
          {suggestions.length === 0 ? (
            <div className="px-4 py-3 text-xs text-slate-500 text-center">
              No plots found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {suggestions.map((plot) => {
                const meta = getStatusMeta(plot.status);
                return (
                  <li key={plot.plotNumber}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAndFocusPlot(plot);
                        setIsFocused(false);
                      }}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-sky-50 text-left transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              Plot {plot.plotNumber}
                            </span>
                            {(plot.offerTag || plot.offerDetails) && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-900">
                                <Tag className="w-2.5 h-2.5" />
                                {plot.offerTag || 'Offer'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {plot.areaSqYards} {plot.unit || 'Sq. Yds'} • {plot.dimensions} •{' '}
                            {plot.facing}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="admin-num text-xs font-bold text-[#1264A0]">
                          {formatINRCompact(plot.priceINR)}
                        </span>
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
