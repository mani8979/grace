import mongoose, { Schema, Document, Types } from 'mongoose';
import {
  DEFAULT_WEBSITE_SETTINGS,
  WebsiteSettingsShape,
} from '../../lib/websiteContentDefaults.js';

export interface IWebsiteSettings extends Document, WebsiteSettingsShape {
  key: 'main';
  home: WebsiteSettingsShape['home'] & {
    featuredPropertyIds: any[];
  };
  updatedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const WebsiteSettingsSchema = new Schema<IWebsiteSettings>(
  {
    key: { type: String, enum: ['main'], unique: true, default: 'main' },
    home: {
      heroLocationLabel: { type: String, trim: true, default: 'Visakhapatnam, Andhra Pradesh' },
      heroHeadlineTe: {
        type: String,
        trim: true,
        default: 'మీకు Land కావాలా? మీ ఆశలకు సరైన స్థలం ఇక్కడే!',
      },
      heroHeadlineEn: {
        type: String,
        trim: true,
        default: 'Looking for Land? Here is the right place for your dreams!',
      },
      heroSupportingText: {
        type: String,
        trim: true,
        default:
          'Discover thoughtfully planned plots and residential layouts in Visakhapatnam. Find the right space for your future with Grace SRK Builders & Developers.',
      },
      heroBgImage: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.home.heroBgImage },
      heroScrollLabel: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.home.heroScrollLabel },
      heroPrimaryCtaLabel: { type: String, trim: true, default: 'Explore Properties' },
      heroPrimaryCtaLink: { type: String, trim: true, default: '/properties' },
      heroSecondaryCtaLabel: { type: String, trim: true, default: 'Schedule a Site Visit' },
      heroSecondaryCtaLink: { type: String, trim: true, default: '/contact?intent=site-visit' },
      heroGallery: [
        {
          url: { type: String, required: true, trim: true },
          alt: { type: String, trim: true, default: '' },
          caption: { type: String, trim: true, default: '' },
        },
      ],
      featuredPropertyIds: [{ type: Schema.Types.ObjectId, ref: 'Property' }],
      companyIntroEyebrow: {
        type: String,
        trim: true,
        default: 'Grace SRK Builders & Developers',
      },
      companyIntroHeading: {
        type: String,
        trim: true,
        default: 'Creating Better Spaces.',
      },
      companyIntroText: {
        type: String,
        trim: true,
        default:
          'A Visakhapatnam land-development firm focused on organized residential plots, practical road geometry, and transparent documentation—built for lasting livability.',
      },
      showcaseEyebrow: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.showcaseEyebrow,
      },
      showcaseHighlightSingular: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.showcaseHighlightSingular,
      },
      showcaseHighlightPlural: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.showcaseHighlightPlural,
      },
      showcaseSuffix: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.showcaseSuffix,
      },
      earthBadgeLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthBadgeLabel,
      },
      earthLocationsLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthLocationsLabel,
      },
      earthHintText: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthHintText,
      },
      earthLoadButtonPrefix: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthLoadButtonPrefix,
      },
      earthBackButtonLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthBackButtonLabel,
      },
      earthDetailsButtonLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthDetailsButtonLabel,
      },
      earthExploreBelowLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.earthExploreBelowLabel,
      },
      earthPinLabels: [
        {
          propertyId: { type: String, trim: true, default: '' },
          label: { type: String, trim: true, default: '' },
        },
      ],
      officeEyebrow: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.officeEyebrow,
      },
      officeHeading: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.officeHeading,
      },
      officeBadgeLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.officeBadgeLabel,
      },
      footerDarkDescription: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.footerDarkDescription,
      },
      footerLightDescription: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.footerLightDescription,
      },
      footerComplianceNote: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.home.footerComplianceNote,
      },
    },
    about: {
      eyebrow: { type: String, trim: true, default: 'About Grace SRK' },
      headline: {
        type: String,
        trim: true,
        default: 'Developing Land With Vision and Purpose.',
      },
      introParagraph: {
        type: String,
        trim: true,
        default:
          'Grace SRK Builders & Developers is dedicated to plotted land developments and planned residential layouts across Visakhapatnam, Andhra Pradesh. Our work centers on transforming well-located land parcels into organized, accessible, and enduring residential environments.',
      },
      secondaryParagraph: {
        type: String,
        trim: true,
        default:
          'Rather than relying on rushed marketing claims, we focus on thoughtful site planning, practical infrastructure design, and straightforward communication with landowners, homebuilders, and plot buyers.',
      },
      heroImage: { type: String, trim: true, default: '/images/layout-entrance-portal.jpg' },
      heroImageCaption: {
        type: String,
        trim: true,
        default: 'Illustrative Visual · Architectural perimeter and gated entrance concept',
      },
      visionTitle: {
        type: String,
        trim: true,
        default: 'Trusted Plotted Foundations Across Visakhapatnam',
      },
      visionText: {
        type: String,
        trim: true,
        default:
          'To establish Grace SRK as a dependable, design-conscious name in land development—where organized layouts, enduring infrastructure, and transparent practices give families and property buyers clarity for generations.',
      },
      missionTitle: {
        type: String,
        trim: true,
        default: 'Disciplined Site Planning & Honest Execution',
      },
      missionText: {
        type: String,
        trim: true,
        default:
          'To identify promising residential corridors, execute well-structured layout planning with clear internal roads and open spaces, verify statutory documentation diligently, and support every enquiry with responsive, factual guidance.',
      },
      leadershipBgImage: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipBgImage,
      },
      leadershipPortraitImage: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipPortraitImage,
      },
      leadershipFounderName: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipFounderName,
      },
      leadershipRoleLabel: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipRoleLabel,
      },
      leadershipBadge: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipBadge,
      },
      leadershipEyebrow: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipEyebrow,
      },
      leadershipHeading: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipHeading,
      },
      leadershipOrganization: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipOrganization,
      },
      leadershipQuote: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipQuote,
      },
      leadershipBioParagraph1: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipBioParagraph1,
      },
      leadershipBioParagraph2: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipBioParagraph2,
      },
      leadershipStats: [
        {
          label: { type: String, trim: true, default: '' },
          value: { type: String, trim: true, default: '' },
        },
      ],
      leadershipFootnote: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.leadershipFootnote,
      },
      focusEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.focusEyebrow },
      focusTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.focusTitle },
      focusSubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.focusSubtitle },
      focusCards: [
        {
          iconKey: { type: String, enum: ['compass', 'layers', 'shield', 'users'], default: 'compass' },
          title: { type: String, trim: true, default: '' },
          text: { type: String, trim: true, default: '' },
        },
      ],
      valuesEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.valuesEyebrow },
      valuesTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.valuesTitle },
      valuesSubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.valuesSubtitle },
      coreValues: [
        {
          code: { type: String, trim: true, default: '01' },
          title: { type: String, trim: true, default: '' },
          description: { type: String, trim: true, default: '' },
        },
      ],
      ctaHeadline: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.ctaHeadline },
      ctaBody: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.ctaBody },
      oldLandsEyebrow: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.oldLandsEyebrow,
      },
      oldLandsTitle: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.oldLandsTitle,
      },
      oldLandsSubtitle: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.about.oldLandsSubtitle,
      },
      oldLandsConfigured: { type: Boolean, default: false },
      oldLands: [
        {
          id: { type: String, required: true, trim: true },
          imageUrl: { type: String, trim: true, default: '' },
          brochureUrl: { type: String, trim: true, default: '' },
          brochureName: { type: String, trim: true, default: '' },
          location: { type: String, trim: true, default: '' },
        },
      ],
      albumEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.albumEyebrow },
      albumTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.albumTitle },
      albumSubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.about.albumSubtitle },
      albumCategories: [
        {
          id: { type: String, required: true, trim: true },
          label: { type: String, required: true, trim: true },
          subtitle: { type: String, trim: true, default: '' },
          iconKey: { type: String, enum: ['building', 'layers', 'compass', 'map'], default: 'building' },
          subCategories: { type: [String], default: [] },
        },
      ],
      albumPhotos: [
        {
          id: { type: String, required: true, trim: true },
          src: { type: String, required: true, trim: true },
          title: { type: String, required: true, trim: true },
          caption: { type: String, trim: true, default: '' },
          mainCategoryId: { type: String, required: true, trim: true },
          subCategory: { type: String, trim: true, default: null },
        },
      ],
    },
    contact: {
      phone: { type: String, trim: true, default: null },
      alternatePhone: { type: String, trim: true, default: null },
      email: { type: String, trim: true, default: null },
      officeAddress: { type: String, trim: true, default: null },
      officeHours: {
        type: String,
        trim: true,
        default: 'By appointment — Visakhapatnam (Hours configurable)',
      },
      whatsappNumber: { type: String, trim: true, default: null },
      whatsappDefaultMessage: {
        type: String,
        trim: true,
        default:
          'Hello Grace SRK, I am interested in learning more about your plotted development projects in Vizag. Please share the details.',
      },
      googleMapsEmbedUrl: { type: String, trim: true, default: null },
      googleMapsDirectionsUrl: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.contact.googleMapsDirectionsUrl,
      },
      officeLat: {
        type: Number,
        default: DEFAULT_WEBSITE_SETTINGS.contact.officeLat,
      },
      officeLng: {
        type: Number,
        default: DEFAULT_WEBSITE_SETTINGS.contact.officeLng,
      },
      callEnabled: { type: Boolean, default: true },
      callDisabledTitle: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.contact.callDisabledTitle,
      },
      callDisabledMessage: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.contact.callDisabledMessage,
      },
      socialLinks: [
        {
          platform: {
            type: String,
            enum: ['LinkedIn', 'Instagram', 'Facebook', 'YouTube'],
            required: true,
          },
          url: { type: String, trim: true, default: null },
        },
      ],
      pageEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.contact.pageEyebrow },
      pageHeading: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.contact.pageHeading },
      pageSubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.contact.pageSubtitle },
      formHeading: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.contact.formHeading },
      deskEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.contact.deskEyebrow },
      deskHeading: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.contact.deskHeading },
    },
    join: {
      eyebrow: { type: String, trim: true, default: 'Collaborate & Connect' },
      headline: { type: String, trim: true, default: 'Grow With Grace SRK.' },
      supportingText: {
        type: String,
        trim: true,
        default:
          'Connect with Grace SRK and explore opportunities to build meaningful relationships in land development across Visakhapatnam.',
      },
      isApplicationsOpen: { type: Boolean, default: true },
      rulesHeading: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.join.rulesHeading,
      },
      rulesConfigured: { type: Boolean, default: false },
      rulesItems: { type: [String], default: undefined },
      commissionSubheading: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.join.commissionSubheading,
      },
      commissionHeading: {
        type: String,
        trim: true,
        default: DEFAULT_WEBSITE_SETTINGS.join.commissionHeading,
      },
      commissionStepsConfigured: { type: Boolean, default: false },
      commissionSteps: [
        {
          id: { type: String, required: true, trim: true },
          sNo: { type: String, required: true, trim: true },
          cadre: { type: String, required: true, trim: true },
          employees: [
            {
              id: { type: String, required: true, trim: true },
              sNo: { type: String, required: true, trim: true },
              name: { type: String, required: true, trim: true },
            },
          ],
        },
      ],
      tracks: [
        {
          id: { type: String, required: true },
          code: { type: String, required: true },
          title: { type: String, required: true },
          status: {
            type: String,
            enum: ['Configurable — Confirm Directly', 'Active'],
            default: 'Configurable — Confirm Directly',
          },
          summary: { type: String, required: true },
          suitableFor: { type: [String], default: [] },
          verifiedBenefitsNote: { type: String, default: '' },
        },
      ],
    },
    brand: {
      legalName: { type: String, trim: true, default: 'Grace SRK Builders & Developers' },
      shortName: { type: String, trim: true, default: 'GRACE SRK' },
      tagline: { type: String, trim: true, default: 'Building Better Tomorrow' },
      primaryMarket: { type: String, trim: true, default: 'Visakhapatnam (Vizag)' },
      state: { type: String, trim: true, default: 'Andhra Pradesh, India' },
      foundedYearNote: {
        type: String,
        trim: true,
        default: 'Editable through Admin Website Content CMS once confirmed by Grace SRK.',
      },
    },
    pages: {
      propertiesEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.propertiesEyebrow },
      propertiesTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.propertiesTitle },
      propertiesSubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.propertiesSubtitle },
      landEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.landEyebrow },
      landTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.landTitle },
      landSubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.landSubtitle },
      landPillars: [
        {
          code: { type: String, trim: true, default: '01' },
          title: { type: String, trim: true, default: '' },
          description: { type: String, trim: true, default: '' },
          image: { type: String, trim: true, default: '' },
          caption: { type: String, trim: true, default: '' },
        },
      ],
      landCtaTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.landCtaTitle },
      galleryEyebrow: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.galleryEyebrow },
      galleryTitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.galleryTitle },
      gallerySubtitle: { type: String, trim: true, default: DEFAULT_WEBSITE_SETTINGS.pages.gallerySubtitle },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser', default: null },
  },
  {
    collection: 'WebsiteSettings',
    timestamps: true,
  }
);

export const WebsiteSettings = mongoose.model<IWebsiteSettings>(
  'WebsiteSettings',
  WebsiteSettingsSchema
);
