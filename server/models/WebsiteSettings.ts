import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IWebsiteSettings extends Document {
  key: 'main';
  home: {
    heroLocationLabel: string;
    heroHeadlineTe: string;
    heroHeadlineEn: string;
    heroSupportingText: string;
    heroBgImage: string;
    heroPrimaryCtaLabel: string;
    heroPrimaryCtaLink: string;
    heroSecondaryCtaLabel: string;
    heroSecondaryCtaLink: string;
    heroGallery: { url: string; alt: string; caption: string }[];
    featuredPropertyIds: Types.ObjectId[];
    companyIntroEyebrow: string;
    companyIntroHeading: string;
    companyIntroText: string;
  };
  about: {
    eyebrow: string;
    headline: string;
    introParagraph: string;
    secondaryParagraph: string;
    heroImage: string;
    heroImageCaption: string;
    visionTitle: string;
    visionText: string;
    missionTitle: string;
    missionText: string;
  };
  contact: {
    phone: string | null;
    alternatePhone: string | null;
    email: string | null;
    officeAddress: string | null;
    officeHours: string;
    whatsappNumber: string | null;
    whatsappDefaultMessage: string;
    googleMapsEmbedUrl: string | null;
    googleMapsDirectionsUrl: string | null;
    socialLinks: {
      platform: 'LinkedIn' | 'Instagram' | 'Facebook' | 'YouTube';
      url: string | null;
    }[];
  };
  join: {
    eyebrow: string;
    headline: string;
    supportingText: string;
    isApplicationsOpen: boolean;
    tracks: {
      id: string;
      code: string;
      title: string;
      status: 'Configurable — Confirm Directly' | 'Active';
      summary: string;
      suitableFor: string[];
      verifiedBenefitsNote: string;
    }[];
  };
  brand: {
    legalName: string;
    shortName: string;
    tagline: string;
    primaryMarket: string;
    state: string;
    foundedYearNote: string;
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
      heroBgImage: { type: String, trim: true, default: '/assets/hero-coastal-valley.png' },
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
      googleMapsDirectionsUrl: { type: String, trim: true, default: null },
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
      tagline: { type: String, trim: true, default: 'Plots, Planned Layouts & Land Development' },
      primaryMarket: { type: String, trim: true, default: 'Visakhapatnam (Vizag)' },
      state: { type: String, trim: true, default: 'Andhra Pradesh, India' },
      foundedYearNote: {
        type: String,
        trim: true,
        default: 'Editable through Admin Website Content CMS once confirmed by Grace SRK.',
      },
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
