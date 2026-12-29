import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Compass,
  ArrowRight,
  Info,
  Calendar,
  CheckCircle2,
  Globe,
  Loader2,
  Maximize2,
  Layers,
} from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { PropertyProject } from '../data/projects';
import {
  formatPropertyLocation,
  formatPropertyMainLocation,
  formatPropertyTitle,
} from '../utils/propertyDisplay';
import type { CorridorMarkerItem, CorridorViewPreset } from '../gis/components/CorridorCesiumGlobe';
import { resolveProjectCorridorLocation } from '../gis/utils/publicGisAdapter';
import { SectionHeading } from './SectionHeading';
import { ScrollReveal } from './ScrollReveal';
import { PublicLayoutExplorerDrawer } from './PublicLayoutExplorerDrawer';

const CorridorCesiumGlobe = lazy(() => import('../gis/components/CorridorCesiumGlobe'));

const VIEW_PRESET_OPTIONS: { key: CorridorViewPreset; label: string }[] = [
  { key: 'corridor', label: 'Corridor 3D' },
  { key: 'coastline', label: 'Bay Coastline' },
  { key: 'world', label: 'World Globe' },
];

export function LocationExplorer() {
  const { properties } = useSiteData();
  const displayProjects = useMemo(() => properties.slice(0, 3), [properties]);

  const [selectedId, setSelectedId] = useState<string>('');
  const [viewPreset, setViewPreset] = useState<CorridorViewPreset>('corridor');
  const [focusSeq, setFocusSeq] = useState(0);
  const [drawerProject, setDrawerProject] = useState<PropertyProject | null>(null);

  const corridors = useMemo<CorridorMarkerItem[]>(
    () =>
      displayProjects.map((proj, idx) => {
        const resolved = resolveProjectCorridorLocation(proj, idx);
        return {
          project: proj,
          indexLabel: `0${idx + 1}`,
          lat: resolved.lat,
          lng: resolved.lng,
          isVerifiedCoord: resolved.isVerifiedCoord,
          hasInteractiveLayout: Boolean(proj.hasInteractiveLayout || proj.ventureGeo?.enabled),
        };
      }),
    [displayProjects]
  );

  if (displayProjects.length === 0) return null;

  const selectedCorridor =
    corridors.find((c) => c.project.id === selectedId) || corridors[0];
  const selectedProject = selectedCorridor.project;

  const handleSelectProject = (projectId: string) => {
    setSelectedId(projectId);
    setFocusSeq((n) => n + 1);
  };

  return (
    <section className="bg-[#F7F9FB] py-16 sm:py-20 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <SectionHeading
          eyebrow="Visakhapatnam Footprint"
          title="Discover Visakhapatnam."
          subtitle="Explore our development corridors on a live 3D Earth globe across Visakhapatnam, and launch directly into the full 3D Global Plot Explorer."
          action={
            <button
              type="button"
              onClick={() => setDrawerProject(selectedProject)}
              className="group inline-flex items-center gap-2 text-[14px] font-semibold text-[#1264A0] hover:text-[#164B78] cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#20B7D5]" />
              <span>Open Full 3D Global Map</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Interactive 3D Cesium Corridor Globe */}
          <ScrollReveal className="lg:col-span-7 flex">
            <div className="w-full bg-white border border-[#E2E8EF] flex flex-col justify-between">
              <div className="px-5 py-3.5 border-b border-[#E2E8EF] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1C2733]">
                  <Compass className="w-4 h-4 text-[#1264A0]" />
                  <span>Interactive 3D Corridor Selector</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                  {VIEW_PRESET_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setViewPreset(opt.key)}
                      className={`px-3 py-1 border rounded-[2px] font-medium transition-colors cursor-pointer ${
                        viewPreset === opt.key
                          ? 'bg-[#1264A0] text-white border-[#1264A0]'
                          : 'bg-[#F7F9FB] text-[#55565A] border-[#E2E8EF] hover:border-[#1264A0]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live 3D Globe Viewport (unmounted while full-screen 3D modal is open to avoid dual WebGL ResourceCache collisions) */}
              {drawerProject ? (
                <div className="aspect-[16/10] min-h-[360px] sm:min-h-[420px] w-full bg-[#06111c] flex flex-col items-center justify-center gap-2 text-white text-xs">
                  <Globe className="w-6 h-6 text-[#20B7D5]" />
                  <span>Full 3D Global Map Explorer Open</span>
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="aspect-[16/10] min-h-[360px] sm:min-h-[420px] w-full bg-[#06111c] flex flex-col items-center justify-center gap-2 text-white text-xs">
                      <Loader2 className="w-6 h-6 animate-spin text-[#20B7D5]" />
                      <span>Initializing Interactive 3D Globe...</span>
                    </div>
                  }
                >
                  <CorridorCesiumGlobe
                    corridors={corridors}
                    selectedProjectId={selectedProject.id}
                    viewPreset={viewPreset}
                    focusSeq={focusSeq}
                    onSelectCorridor={handleSelectProject}
                    onOpenGlobal3D={(proj) => setDrawerProject(proj)}
                  />
                </Suspense>
              )}

              {/* Bottom Corridor Pin Selector Bar */}
              <div className="p-3 bg-[#F7F9FB] border-t border-[#E2E8EF] grid grid-cols-1 sm:grid-cols-3 gap-2">
                {corridors.map((item) => {
                  const isActive = selectedProject.id === item.project.id;
                  return (
                    <button
                      key={item.project.id}
                      type="button"
                      onClick={() => handleSelectProject(item.project.id)}
                      className={`px-3 py-2 text-left text-[12px] font-semibold border rounded-[2px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#1264A0] text-white border-[#1264A0]'
                          : 'bg-white text-[#1C2733] border-[#E2E8EF] hover:border-[#1264A0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="block text-[10px] opacity-80">
                          {item.indexLabel} · {item.project.status}
                        </span>
                        {item.hasInteractiveLayout && (
                          <span
                            className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide rounded-[2px] ${
                              isActive
                                ? 'bg-[#20B7D5] text-[#0D2136]'
                                : 'bg-sky-50 text-[#1264A0] border border-sky-200'
                            }`}
                          >
                            3D Plots
                          </span>
                        )}
                      </div>
                      <span className="truncate block mt-0.5">{item.project.corridorFilter}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>

          {/* Right Dynamic Location Details Panel */}
          <ScrollReveal delay={0.12} className="lg:col-span-5 flex">
            <div className="w-full bg-white border border-[#E2E8EF] p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 bg-[#1264A0] text-white text-[11px] font-semibold uppercase tracking-[0.12em]">
                    {selectedProject.status}
                  </span>
                  {selectedCorridor.hasInteractiveLayout && (
                    <span className="px-2.5 py-1 bg-sky-50 border border-sky-200 text-[11px] font-semibold text-[#1264A0]">
                      Interactive 3D Plots Live
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#173B70] flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-[#1264A0] shrink-0" />
                    <span>{formatPropertyMainLocation(selectedProject)}</span>
                  </h3>
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-lg border border-[#176BA0]/25 border-l-4 border-l-[#20B7D5] bg-[#F4F9FD] px-3 py-1.5 font-heading text-[15px] font-bold text-[#1C2733]">
                      <Layers className="w-3.5 h-3.5 text-[#1264A0] shrink-0" />
                      <span>{formatPropertyTitle(selectedProject)}</span>
                    </span>
                  </div>
                  <p className="text-[13px] text-[#55565A]">
                    {formatPropertyLocation(selectedProject)}
                  </p>
                </div>

                {/* Connectivity Points */}
                <div className="border-y border-[#E2E8EF] divide-y divide-[#E2E8EF]">
                  {selectedProject.locationConnectivity.map((loc) => (
                    <div key={loc.label} className="py-3 flex items-start gap-2.5 text-[13px]">
                      {loc.verified ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-4 h-4 text-[#20B7D5] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold text-[#1C2733] block">{loc.label}</span>
                        <span className="text-[#55565A]">{loc.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-[#F7F9FB] border-l-2 border-[#20B7D5] p-3.5 text-[12px] text-[#55565A]">
                  <span className="font-semibold text-[#1C2733] block">Coordinate Status</span>
                  {selectedCorridor.isVerifiedCoord
                    ? `Verified coordinates (${selectedCorridor.lat.toFixed(6)}° N, ${selectedCorridor.lng.toFixed(6)}° E) — linked to live 3D Global Plot Explorer.`
                    : `${selectedProject.mapIntegration.regionSummary} (3D pin at ${selectedCorridor.lat.toFixed(3)}° N, ${selectedCorridor.lng.toFixed(3)}° E)`}
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setDrawerProject(selectedProject)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white text-[13px] font-semibold rounded-[2px] transition-all cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-[#20B7D5]" />
                  <span>Open Original 3D Global Map</span>
                  <Maximize2 className="w-3.5 h-3.5 opacity-90" />
                </button>

                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to={`/properties/${selectedProject.slug}?map=3d#explore-layout`}
                    className="group flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] text-[13px] font-semibold rounded-[2px] transition-colors"
                  >
                    <span>View Location &amp; 3D Map</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    to={`/contact?project=${selectedProject.slug}&intent=site-visit`}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#CBD6E2] text-[#1C2733] hover:border-[#1264A0] hover:bg-[#F7F9FB] text-[13px] font-semibold rounded-[2px] transition-colors"
                  >
                    <Calendar className="w-4 h-4 text-[#1264A0]" />
                    <span>Site Visit</span>
                  </Link>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>

      {/* Original Full-Screen 3D Global Map Drawer */}
      <PublicLayoutExplorerDrawer
        project={drawerProject}
        defaultMapMode="3d"
        allowGlobal3DPreview
        onClose={() => setDrawerProject(null)}
      />
    </section>
  );
}
