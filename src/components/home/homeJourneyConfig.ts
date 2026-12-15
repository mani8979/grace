import type { PropertyProject } from '../../data/projects';
import { resolveProjectCorridorLocation } from '../../gis/utils/publicGisAdapter';

export interface CameraWaypoint {
  id: string;
  progress: number;
  label: string;
  subtitle: string;
  longitude: number;
  latitude: number;
  altitude: number;
  /** Unwrapped continuous heading in degrees so rotations never wrap 360->0 */
  headingDeg: number;
  pitchDeg: number;
}

export interface CameraPose {
  longitude: number;
  latitude: number;
  altitude: number;
  headingDeg: number;
  pitchDeg: number;
  stageId: string;
  stageLabel: string;
  stageSubtitle: string;
  /** 1.0 at Hero (p = 0), fades out cleanly by p = 0.075 */
  heroVisibility: number;
}

export interface HomeCorridorPin {
  id: string;
  code: string;
  name: string;
  ventureTitle: string;
  subtitle: string;
  description: string;
  longitude: number;
  latitude: number;
  bearingDeg: number;
  cameraAltitudeM: number;
  cameraHeadingDeg: number;
  cameraPitchDeg: number;
  highlights: string[];
  badgeDot?: boolean;
  slug: string;
  category: string;
  status: string;
  availabilityStatus: string;
  hasInteractiveLayout: boolean;
  totalPlots: number;
  availablePlots: number;
  isVerifiedCoord: boolean;
  project?: PropertyProject;
}

export const HERO_SCROLL_PROGRESS = 0.0;

export const HOME_JOURNEY_WAYPOINTS: CameraWaypoint[] = [
  {
    id: 'hero-landscape',
    progress: 0.0,
    label: 'Natural Horizon',
    subtitle: 'Building Better Tomorrow',
    longitude: 82.8,
    latitude: 17.35,
    altitude: 320_000,
    headingDeg: 350,
    pitchDeg: -68,
  },
  {
    id: 'atmosphere-exit',
    progress: 0.14,
    label: 'Atmosphere Ascent',
    subtitle: 'Pulling Back Into Orbit',
    longitude: 72.0,
    latitude: 17.5,
    altitude: 3_600_000,
    headingDeg: 353,
    pitchDeg: -82,
  },
  {
    id: 'global-earth',
    progress: 0.28,
    label: 'Planet Earth',
    subtitle: 'Complete Global View',
    longitude: 56.0,
    latitude: 18.0,
    altitude: 17_500_000,
    headingDeg: 360,
    pitchDeg: -90,
  },
  {
    id: 'asia',
    progress: 0.45,
    label: 'Asia',
    subtitle: 'Continental Approach',
    longitude: 82.0,
    latitude: 26.0,
    altitude: 7_500_000,
    headingDeg: 358,
    pitchDeg: -85,
  },
  {
    id: 'india',
    progress: 0.62,
    label: 'India',
    subtitle: 'Descending Toward India',
    longitude: 78.9629,
    latitude: 20.5937,
    altitude: 3_200_000,
    headingDeg: 356,
    pitchDeg: -78,
  },
  {
    id: 'andhra-pradesh',
    progress: 0.8,
    label: 'Andhra Pradesh',
    subtitle: 'Visakhapatnam Regional Corridor',
    longitude: 81.85,
    latitude: 17.25,
    altitude: 480_000,
    headingDeg: 355,
    pitchDeg: -68,
  },
  {
    id: 'locations-overview',
    progress: 1.0,
    label: 'Visakhapatnam Locations',
    subtitle: 'Select a Pin to Load Property',
    longitude: 83.22,
    latitude: 17.76,
    altitude: 137_400,
    headingDeg: 357,
    pitchDeg: -75,
  },
];

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Evaluates the C1-smooth trajectory from Sunrise Hero -> Space -> Global Earth ->
 * Asia -> India -> Andhra Pradesh -> Visakhapatnam Regional Corridor.
 */
export function sampleHomeCameraJourney(
  rawProgress: number,
  waypoints: CameraWaypoint[] = HOME_JOURNEY_WAYPOINTS
): CameraPose {
  const p = clamp(rawProgress, 0, 1);
  const heroVisibility = clamp(1 - p / 0.075, 0, 1);

  if (p <= waypoints[0].progress) {
    const w = waypoints[0];
    return {
      longitude: w.longitude,
      latitude: w.latitude,
      altitude: w.altitude,
      headingDeg: w.headingDeg,
      pitchDeg: w.pitchDeg,
      stageId: w.id,
      stageLabel: w.label,
      stageSubtitle: w.subtitle,
      heroVisibility,
    };
  }

  const last = waypoints[waypoints.length - 1];
  if (p >= last.progress) {
    return {
      longitude: last.longitude,
      latitude: last.latitude,
      altitude: last.altitude,
      headingDeg: last.headingDeg,
      pitchDeg: last.pitchDeg,
      stageId: last.id,
      stageLabel: last.label,
      stageSubtitle: last.subtitle,
      heroVisibility: 0,
    };
  }

  let segIdx = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    if (p >= waypoints[i].progress && p <= waypoints[i + 1].progress) {
      segIdx = i;
      break;
    }
  }

  const w0 = waypoints[Math.max(0, segIdx - 1)];
  const w1 = waypoints[segIdx];
  const w2 = waypoints[segIdx + 1];
  const w3 = waypoints[Math.min(waypoints.length - 1, segIdx + 2)];

  const span = Math.max(1e-6, w2.progress - w1.progress);
  const t = clamp((p - w1.progress) / span, 0, 1);

  const lon = catmullRom(w0.longitude, w1.longitude, w2.longitude, w3.longitude, t);
  const lat = catmullRom(w0.latitude, w1.latitude, w2.latitude, w3.latitude, t);

  const logA0 = Math.log10(w0.altitude);
  const logA1 = Math.log10(w1.altitude);
  const logA2 = Math.log10(w2.altitude);
  const logA3 = Math.log10(w3.altitude);
  const logAltRaw = catmullRom(logA0, logA1, logA2, logA3, t);
  const logAlt = clamp(logAltRaw, Math.min(logA1, logA2) - 0.02, Math.max(logA1, logA2) + 0.02);

  const heading = catmullRom(w0.headingDeg, w1.headingDeg, w2.headingDeg, w3.headingDeg, t);
  const pitchRaw = catmullRom(w0.pitchDeg, w1.pitchDeg, w2.pitchDeg, w3.pitchDeg, t);
  const pitch = clamp(pitchRaw, -90, -15);

  const activeWaypoint = t < 0.55 ? w1 : w2;

  return {
    longitude: lon,
    latitude: lat,
    altitude: Math.pow(10, logAlt),
    headingDeg: heading,
    pitchDeg: pitch,
    stageId: activeWaypoint.id,
    stageLabel: activeWaypoint.label,
    stageSubtitle: activeWaypoint.subtitle,
    heroVisibility,
  };
}

/**
 * Converts live MongoDB Atlas PropertyProject records into interactive 3D corridor pins.
 */
export function buildHomeCorridorPins(properties: PropertyProject[]): HomeCorridorPin[] {
  return properties.map((project, idx) => {
    const resolved = resolveProjectCorridorLocation(project, idx);
    const totalPlots = project.plotStats?.totalCount ?? project.totalPlots ?? project.plots?.length ?? 0;
    const availablePlots = project.plotStats?.availableCount ?? 0;

    const specs: string[] = [];
    if (project.availablePlotSizes && project.availablePlotSizes !== 'Details Coming Soon') {
      specs.push(project.availablePlotSizes);
    }
    if (project.plotDimensionsSummary && project.plotDimensionsSummary !== 'Details Coming Soon') {
      specs.push(project.plotDimensionsSummary);
    }
    if (totalPlots > 0) {
      specs.push(`${availablePlots}/${totalPlots} Plots Available`);
    }
    if (Array.isArray(project.amenities) && project.amenities.length > 0) {
      for (const item of project.amenities) {
        if (specs.length >= 3) break;
        if (!specs.includes(item)) specs.push(item);
      }
    }
    if (!specs.length) {
      specs.push(project.category, project.status);
    }

    const headings = [-18, -32, -20];
    const hasInteractive = Boolean(project.hasInteractiveLayout || totalPlots > 0);

    return {
      id: project.id,
      code: String(idx + 1).padStart(2, '0'),
      name: project.corridorFilter || project.locality || project.location,
      ventureTitle: project.title,
      subtitle: project.location,
      description:
        project.shortIntro ||
        project.description ||
        project.overview?.[0] ||
        project.heroImageCaption ||
        'Planned residential layout along the Visakhapatnam growth corridor.',
      longitude: resolved.lng,
      latitude: resolved.lat,
      bearingDeg: project.ventureGeo?.anchor?.bearingDeg ?? 0,
      cameraAltitudeM: hasInteractive ? 235 : 1150,
      cameraHeadingDeg: headings[idx % headings.length],
      cameraPitchDeg: -38,
      highlights: specs.slice(0, 3),
      badgeDot: Boolean(project.hasInteractiveLayout || project.featured),
      slug: project.slug,
      category: project.category,
      status: project.status,
      availabilityStatus: project.availabilityStatus || project.status,
      hasInteractiveLayout: Boolean(project.hasInteractiveLayout || totalPlots > 0),
      totalPlots,
      availablePlots,
      isVerifiedCoord: resolved.isVerifiedCoord,
      project,
    };
  });
}
