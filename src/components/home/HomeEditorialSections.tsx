import { Link } from 'react-router-dom';
import { useSiteData } from '../../context/SiteDataContext';
import { LandMarqueeShowcase } from '../LandMarqueeShowcase';

/**
 * Home lower band:
 * - Preserved Visakhapatnam Land Showcase ("Six Planned Land Horizons Across Vizag")
 * - Minimal Dark Footer linking cleanly to the dedicated separate pages
 *   (/about, /projects, /locations, /contact)
 */
export function HomeEditorialSections() {
  const { settings } = useSiteData();
  const brand = settings?.brand;

  return (
    <div className="relative z-10 bg-white">
      {/* Preserved Visakhapatnam Land Showcase */}
      <div id="showcase" className="relative bg-[#05080D]">
        <LandMarqueeShowcase />
      </div>

      {/* Minimal Dark Footer */}
      <footer className="home-cinematic-shell border-t border-white/10 bg-[#050505] py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-6 sm:flex-row sm:items-center lg:px-10">
          <div>
            <div className="inline-block rounded-xl bg-white px-4 py-2 shadow-sm">
              <img
                src="/brand/logo-horizontal-color.png"
                alt="GRACE SRK Builders & Developers"
                className="h-10 w-auto object-contain"
              />
            </div>
            <p className="mt-3 max-w-md text-xs text-white/55">
              {brand?.legalName || 'GRACE SRK Builders & Developers'} ·{' '}
              {brand?.primaryMarket || 'Visakhapatnam'}, {brand?.state || 'Andhra Pradesh'}.
              Geospatial 3D Real-Estate &amp; Survey-Led Residential Layouts.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-xs text-white/65">
            <Link to="/" className="hover:text-[#31C6E8]">
              Home
            </Link>
            <Link to="/about" className="hover:text-[#31C6E8]">
              About
            </Link>
            <Link to="/projects" className="hover:text-[#31C6E8]">
              Projects
            </Link>
            <Link to="/locations" className="hover:text-[#31C6E8]">
              Locations
            </Link>
            <Link to="/contact" className="hover:text-[#31C6E8]">
              Contact
            </Link>
            <Link to="/land-development" className="hover:text-[#31C6E8]">
              Engineering
            </Link>
            <Link to="/gallery" className="hover:text-[#31C6E8]">
              Gallery
            </Link>
            <Link to="/join" className="hover:text-[#31C6E8]">
              Join Us
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
