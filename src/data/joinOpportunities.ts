export interface JoinTrack {
  id: string;
  code: string;
  title: string;
  /**
   * Set to 'Active' once confirmed by Grace SRK management.
   * 'Configurable' communicates clearly that eligibility and partnership terms
   * are verified directly upon enquiry rather than assumed upfront.
   */
  status: 'Configurable — Confirm Directly' | 'Active';
  summary: string;
  suitableFor: string[];
  verifiedBenefitsNote: string;
}

export const joinOpportunities: JoinTrack[] = [
  {
    id: 'channel-partner',
    code: '01',
    title: 'Channel Partner Enquiries',
    status: 'Configurable — Confirm Directly',
    summary:
      'For independent real estate consultants and advisory firms in Visakhapatnam seeking structured collaboration on upcoming or ongoing plotted developments.',
    suitableFor: [
      'Registered property consultants in Andhra Pradesh',
      'NRI & local residential plot advisory desks',
      'Established real estate brokerage teams',
    ],
    verifiedBenefitsNote:
      'Commission structures, onboarding documentation, and project briefs are shared directly after official confirmation.',
  },
  {
    id: 'sales-associate',
    code: '02',
    title: 'Real Estate Sales Associates',
    status: 'Configurable — Confirm Directly',
    summary:
      'Express interest in client advisory, site-visit coordination, and property relationship roles supporting Grace SRK developments.',
    suitableFor: [
      'Visakhapatnam field sales & site-visit executives',
      'Customer relationship & enquiry coordinators',
      'Professionals familiar with Vizag residential corridors',
    ],
    verifiedBenefitsNote:
      'Role availability and engagement terms are confirmed individually based on active project schedules.',
  },
  {
    id: 'landowner-partnership',
    code: '03',
    title: 'Landowner & Joint Development',
    status: 'Configurable — Confirm Directly',
    summary:
      'For landowners across Visakhapatnam and neighboring growth corridors exploring planned layout development or structured land partnerships.',
    suitableFor: [
      'Clear-title land parcels suited for residential layout planning',
      'Contiguous acreage near arterial Visakhapatnam corridors',
      'Families or entities seeking transparent development execution',
    ],
    verifiedBenefitsNote:
      'Site feasibility, title verification, and development structures are evaluated strictly case by case.',
  },
  {
    id: 'business-careers',
    code: '04',
    title: 'Engineering, Vendors & Careers',
    status: 'Configurable — Confirm Directly',
    summary:
      'Connect regarding civil engineering, land surveying, landscape execution, or administrative career opportunities with Grace SRK.',
    suitableFor: [
      'Civil engineers & layout site supervisors',
      'Licensed land surveyors & CAD planning specialists',
      'Infrastructure & landscaping execution partners',
    ],
    verifiedBenefitsNote:
      'Current vendor empanelment and team openings are reviewed against upcoming site development phases.',
  },
];
