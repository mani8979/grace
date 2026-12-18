export interface GisPlotStatistics {
  total: number;
  available: number;
  booked: number;
  sold: number;
  reserved: number;
  registered: number;
  blocked: number;
}

interface StatCardProps {
  label: string;
  value: number;
  dotColor: string;
  accentClass: string;
  isActive: boolean;
  onClick: () => void;
}

function StatCard({ label, value, dotColor, accentClass, isActive, onClick }: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-lg border px-3 py-2.5 transition cursor-pointer ${
        isActive
          ? 'bg-sky-50 border-[#1264A0] ring-1 ring-[#1264A0]/30 shadow-xs'
          : 'bg-white border-[#E2E8EF] hover:border-[#1264A0]/50'
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11px] font-semibold text-slate-600">{label}</span>
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
      </div>
      <div className={`admin-num text-xl font-bold mt-1 ${accentClass}`}>{value}</div>
    </button>
  );
}

export function PlotStatistics({
  statistics,
  activeFilter,
  onSelectFilter,
}: {
  statistics: GisPlotStatistics;
  activeFilter: string;
  onSelectFilter: (key: string) => void;
}) {
  const { total, available, booked, sold, reserved, registered } = statistics;
  const availPct = total > 0 ? Math.round((available / total) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <StatCard
          label="Total Plots"
          value={total}
          dotColor="#1264A0"
          accentClass="text-slate-900"
          isActive={activeFilter === 'all'}
          onClick={() => onSelectFilter('all')}
        />
        <StatCard
          label="Available"
          value={available}
          dotColor="#FFF3B0"
          accentClass="text-amber-800"
          isActive={activeFilter === 'available'}
          onClick={() => onSelectFilter('available')}
        />
        <StatCard
          label="Booked"
          value={booked}
          dotColor="#FB923C"
          accentClass="text-orange-700"
          isActive={activeFilter === 'booked'}
          onClick={() => onSelectFilter('booked')}
        />
        <StatCard
          label="Sold / Reg."
          value={sold + registered}
          dotColor="#22C55E"
          accentClass="text-emerald-700"
          isActive={activeFilter === 'sold'}
          onClick={() => onSelectFilter('sold')}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-600 bg-[#F7F9FB] rounded-lg px-2.5 py-1.5 border border-[#E2E8EF]">
        <span>
          Reserved:{' '}
          <button
            type="button"
            onClick={() => onSelectFilter('reserved')}
            className="admin-num font-bold text-red-700 hover:underline cursor-pointer"
          >
            {reserved}
          </button>
        </span>
        <span>
          Registered:{' '}
          <button
            type="button"
            onClick={() => onSelectFilter('registered')}
            className="admin-num font-bold text-blue-700 hover:underline cursor-pointer"
          >
            {registered}
          </button>
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-medium text-slate-500">
          <span>Inventory Availability</span>
          <span className="admin-num text-[#1264A0] font-semibold">{availPct}% Available</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex border border-slate-200/70">
          {total > 0 && (
            <>
              <div
                style={{ width: `${(available / total) * 100}%`, backgroundColor: '#FDE047' }}
                className="h-full transition-all duration-300"
              />
              <div
                style={{ width: `${(booked / total) * 100}%`, backgroundColor: '#FB923C' }}
                className="h-full transition-all duration-300"
              />
              <div
                style={{ width: `${(reserved / total) * 100}%`, backgroundColor: '#EF4444' }}
                className="h-full transition-all duration-300"
              />
              <div
                style={{ width: `${(sold / total) * 100}%`, backgroundColor: '#22C55E' }}
                className="h-full transition-all duration-300"
              />
              <div
                style={{ width: `${(registered / total) * 100}%`, backgroundColor: '#3B82F6' }}
                className="h-full transition-all duration-300"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
