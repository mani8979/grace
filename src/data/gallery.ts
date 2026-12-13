export type GalleryCategory =
  | 'All'
  | 'Land Projects'
  | 'Layout Development'
  | 'Site Progress'
  | 'Infrastructure'
  | 'Project Locations'
  | 'Completed Developments';

export interface GalleryItem {
  id: string;
  src: string;
  title: string;
  category: Exclude<GalleryCategory, 'All'>;
  caption: string;
  provenance: string;
  isIllustrative: boolean;
}

export const galleryCategories: GalleryCategory[] = [
  'All',
  'Land Projects',
  'Layout Development',
  'Site Progress',
  'Infrastructure',
  'Project Locations',
  'Completed Developments',
];

export const galleryItems: GalleryItem[] = [
  {
    id: 'gal-1',
    src: '/images/hero-plotted-layout.jpg',
    title: 'Aerial Plotted Layout Concept',
    category: 'Land Projects',
    caption: 'Planned grid avenues, demarcated plots, and central community greenery framed against coastal hills.',
    provenance: 'Illustrative Photography · Representative Layout',
    isIllustrative: true,
  },
  {
    id: 'gal-2',
    src: '/images/layout-internal-avenue.jpg',
    title: '40-Foot Paved Internal Avenue',
    category: 'Infrastructure',
    caption: 'Concrete carriageway, precast kerbs, planted verges, and boundary demarcation markers.',
    provenance: 'Illustrative Photography · Representative Standard',
    isIllustrative: true,
  },
  {
    id: 'gal-3',
    src: '/images/site-progress-earthworks.jpg',
    title: 'Sub-Base Grading & Kerb Alignment',
    category: 'Site Progress',
    caption: 'Compacted red-earth road formation with concrete kerbstone setting and survey pegs.',
    provenance: 'Illustrative Photography · Representative Work Stage',
    isIllustrative: true,
  },
  {
    id: 'gal-4',
    src: '/images/land-surveying.jpg',
    title: 'Precision Total Station Surveying',
    category: 'Layout Development',
    caption: 'Field survey instrumentation establishing accurate contours and boundary benchmarks.',
    provenance: 'Verified Stock Photograph · Wikimedia Commons (CC BY 4.0)',
    isIllustrative: false,
  },
  {
    id: 'gal-5',
    src: '/images/vizag-coast-aerial.jpg',
    title: 'Visakhapatnam Coastline Aerial',
    category: 'Project Locations',
    caption: 'Aerial coastline view along Rushikonda, Visakhapatnam — natural geography of our primary market.',
    provenance: 'Real Visakhapatnam Photograph · Wikimedia Commons (CC BY-SA 4.0)',
    isIllustrative: false,
  },
  {
    id: 'gal-6',
    src: '/images/vizag-hills-aerial.jpg',
    title: 'Eastern Ghats & Visakhapatnam Basin',
    category: 'Project Locations',
    caption: 'Aerial view capturing Visakhapatnam’s hillside topography and expanding residential corridors.',
    provenance: 'Real Visakhapatnam Photograph · Wikimedia Commons (CC BY-SA 4.0)',
    isIllustrative: false,
  },
  {
    id: 'gal-7',
    src: '/images/layout-green-park.jpg',
    title: 'Landscaped Community Park & Walkway',
    category: 'Completed Developments',
    caption: 'Stone-paved pedestrian paths, manicured turf, and shaded seating pergolas inside open spaces.',
    provenance: 'Illustrative Photography · Representative Amenity',
    isIllustrative: true,
  },
  {
    id: 'gal-8',
    src: '/images/layout-entrance-portal.jpg',
    title: 'Architectural Stone & Concrete Portal',
    category: 'Completed Developments',
    caption: 'Minimalist perimeter wall and controlled entry avenue designed for lasting visual permanence.',
    provenance: 'Illustrative Photography · Representative Entrance',
    isIllustrative: true,
  },
  {
    id: 'gal-9',
    src: '/images/vizag-corridor-aerial.jpg',
    title: 'Coastal Arterial Corridor Setting',
    category: 'Land Projects',
    caption: 'Multi-lane coastal arterial road bordered by green Eastern Ghats hills and organized plots.',
    provenance: 'Illustrative Photography · Representative Corridor',
    isIllustrative: true,
  },
  {
    id: 'gal-10',
    src: '/images/road-paving-infra.jpg',
    title: 'Road Surface Compaction & Paving',
    category: 'Infrastructure',
    caption: 'Heavy civil machinery executing asphalt paving and surface compaction.',
    provenance: 'Verified Stock Photograph · Wikimedia Commons (CC BY-SA 4.0)',
    isIllustrative: false,
  },
];
