import React, { useEffect, useState } from 'react';
import {
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Info,
  X,
  User,
  Users,
  Award,
  ExternalLink,
  MessageCircle,
  Phone,
  UserCheck,
  ShieldCheck,
} from 'lucide-react';
import { joinOpportunities } from '../data/joinOpportunities';
import { useSiteData } from '../context/SiteDataContext';
import { siteConfig } from '../config/siteConfig';
import {
  DEFAULT_COMMISSION_STEPS,
  DEFAULT_JOIN_RULES,
  DEFAULT_WEBSITE_SETTINGS,
  type CommissionCadreStepItem,
} from '../../lib/websiteContentDefaults';
import { normalizeWhatsAppDigits } from '../../lib/phoneUtils';
import { dispatchEnquiryPayload, SubmissionResult } from '../utils/enquirySubmission';
import { formatDirectWhatsAppHref } from '../utils/whatsappOfferMessage';
import { usePageMeta } from '../utils/usePageMeta';

type IndividualJoinPath = 'join-in-team' | 'own-team';
type TeamPopupStep = 'choose' | 'details' | 'submitted';

interface JoinFormState {
  preferredCadre: string;
  name: string;
  mobile: string;
  email: string;
  areaOfInterest: string;
  message: string;
}

type JoinKey = 'name' | 'mobile' | 'email' | 'message';
type JoinErrors = Partial<Record<JoinKey, string>>;

export function JoinPage() {
  usePageMeta({
    title: 'Join Grace SRK | Commission Structure, Associates & Team Collaborations',
    description:
      'Explore the Grace SRK Builders & Developers Commission Structure, view cadre rosters, and apply individually or with a sales team in Visakhapatnam.',
  });

  const { settings } = useSiteData();
  const joinCms = settings?.join;
  const activeTracks =
    joinCms?.tracks && joinCms.tracks.length > 0 ? joinCms.tracks : joinOpportunities;
  const applicationsOpen = joinCms?.isApplicationsOpen ?? true;

  const commissionSubheading =
    joinCms?.commissionSubheading || DEFAULT_WEBSITE_SETTINGS.join.commissionSubheading;
  const commissionHeading =
    joinCms?.commissionHeading || DEFAULT_WEBSITE_SETTINGS.join.commissionHeading;
  const commissionSteps: CommissionCadreStepItem[] =
    joinCms?.commissionSteps && joinCms.commissionSteps.length > 0
      ? joinCms.commissionSteps
      : joinCms?.commissionStepsConfigured
        ? []
        : DEFAULT_COMMISSION_STEPS;

  const rulesHeading = joinCms?.rulesHeading || DEFAULT_WEBSITE_SETTINGS.join.rulesHeading;
  const rulesItems: string[] =
    joinCms?.rulesItems && joinCms.rulesItems.length > 0
      ? joinCms.rulesItems
      : joinCms?.rulesConfigured
        ? []
        : DEFAULT_JOIN_RULES;

  const activeWhatsappDigits = normalizeWhatsAppDigits(
    settings?.contact?.whatsappNumber || siteConfig.whatsapp.number
  );

  const [selectedStep, setSelectedStep] = useState<CommissionCadreStepItem | null>(null);
  const [lastWhatsappHref, setLastWhatsappHref] = useState<string | null>(null);

  // Join as Individual Modal State
  const [indivModalOpen, setIndivModalOpen] = useState(false);
  const [indivModalStep, setIndivModalStep] = useState<'form' | 'submitted'>('form');
  const [indivModalName, setIndivModalName] = useState('');
  const [indivModalMobile, setIndivModalMobile] = useState('');
  const [indivModalEmail, setIndivModalEmail] = useState('');
  const [indivModalContent, setIndivModalContent] = useState('');
  const [indivModalErrors, setIndivModalErrors] = useState<{
    name?: string;
    mobile?: string;
    email?: string;
  }>({});
  const [indivModalSubmitting, setIndivModalSubmitting] = useState(false);
  const [indivModalWhatsappHref, setIndivModalWhatsappHref] = useState<string | null>(null);

  // Join with Team Modal State
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamModalStep, setTeamModalStep] = useState<TeamPopupStep>('choose');
  const [teamModalOption, setTeamModalOption] = useState<IndividualJoinPath>('join-in-team');
  const [teamModalSelected, setTeamModalSelected] = useState<string>('');
  const [teamModalName, setTeamModalName] = useState('');
  const [teamModalMobile, setTeamModalMobile] = useState('');
  const [teamModalOwnTeamName, setTeamModalOwnTeamName] = useState('');
  const [teamModalOwnTeamSize, setTeamModalOwnTeamSize] = useState('');
  const [teamModalErrors, setTeamModalErrors] = useState<{
    name?: string;
    mobile?: string;
    selection?: string;
  }>({});
  const [teamModalSubmitting, setTeamModalSubmitting] = useState(false);
  const [teamModalWhatsappHref, setTeamModalWhatsappHref] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStep && !teamModalOpen && !indivModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedStep(null);
        setTeamModalOpen(false);
        setIndivModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStep, teamModalOpen, indivModalOpen]);

  const openJoinAsIndividualPopup = () => {
    setIndivModalStep('form');
    setIndivModalErrors({});
    setIndivModalWhatsappHref(null);
    setIndivModalOpen(true);
  };

  const handleIndivModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrs: { name?: string; mobile?: string; email?: string } = {};
    if (!indivModalName.trim() || indivModalName.trim().length < 2) {
      nextErrs.name = 'Please enter your name.';
    }
    const cleanPhone = indivModalMobile.replace(/[\s\-()]/g, '');
    if (!cleanPhone || !/^\+?\d{10,15}$/.test(cleanPhone)) {
      nextErrs.mobile = 'Please enter a valid 10-digit mobile number.';
    }
    const trimmedEmail = indivModalEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrs.email = 'Please enter a valid email address.';
    }
    setIndivModalErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    const waLines = [
      'Hi Grace SRK Builders & Developers, I want to join as an individual professional.',
      `Name: ${indivModalName.trim()}`,
      `Phone: ${indivModalMobile.trim()}`,
      ...(trimmedEmail ? [`Email: ${trimmedEmail}`] : []),
      ...(indivModalContent.trim() ? [`Content: ${indivModalContent.trim()}`] : []),
    ];

    const waHref = formatDirectWhatsAppHref(activeWhatsappDigits, waLines.join('\n'));
    setIndivModalWhatsappHref(waHref);

    const openedTab = window.open(waHref, '_blank', 'noopener,noreferrer');
    if (!openedTab) {
      window.location.assign(waHref);
    }

    setIndivModalSubmitting(true);
    try {
      await dispatchEnquiryPayload({
        formType: 'join-network',
        joinMode: 'Individual',
        name: indivModalName.trim(),
        mobile: indivModalMobile.trim(),
        email: trimmedEmail,
        areaOfInterest: 'Join as Individual',
        message: indivModalContent.trim() || 'Join as Individual enquiry',
      });
    } catch {
      // WhatsApp redirect already launched synchronously on user click
    } finally {
      setIndivModalSubmitting(false);
      setIndivModalStep('submitted');
    }
  };

  const openJoinWithTeamPopup = () => {
    setTeamModalStep('choose');
    setTeamModalErrors({});
    setTeamModalWhatsappHref(null);
    setTeamModalOpen(true);
  };

  const selectTeamPopupOption = (option: IndividualJoinPath) => {
    setTeamModalOption(option);
    setTeamModalErrors({});
    setTeamModalStep('details');
  };

  const handleTeamModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrs: { name?: string; mobile?: string; selection?: string } = {};
    if (!teamModalName.trim() || teamModalName.trim().length < 2) {
      nextErrs.name = 'Please enter your name.';
    }
    const cleanPhone = teamModalMobile.replace(/[\s\-()]/g, '');
    if (!cleanPhone || !/^\+?\d{10,15}$/.test(cleanPhone)) {
      nextErrs.mobile = 'Please enter a valid 10-digit mobile number.';
    }
    if (commissionSteps.length > 0 && !teamModalSelected.trim()) {
      nextErrs.selection = 'Please select anyone from the given team or designation list.';
    }
    setTeamModalErrors(nextErrs);
    if (Object.keys(nextErrs).length > 0) return;

    const optionLabel =
      teamModalOption === 'own-team' ? 'Join With Your Own Team' : 'Join in a Team';

    const waLines = [
      'Hi Grace SRK Builders & Developers, I would like to join with team.',
      `Team Option: ${optionLabel}`,
      ...(teamModalSelected.trim() ? [`Selected From Directory: ${teamModalSelected.trim()}`] : []),
      ...(teamModalOption === 'own-team' && teamModalOwnTeamName.trim()
        ? [`Team Name: ${teamModalOwnTeamName.trim()}`]
        : []),
      ...(teamModalOption === 'own-team' && teamModalOwnTeamSize.trim()
        ? [`Team Size: ${teamModalOwnTeamSize.trim()}`]
        : []),
      `Name: ${teamModalName.trim()}`,
      `Phone: ${teamModalMobile.trim()}`,
    ];

    const waHref = formatDirectWhatsAppHref(activeWhatsappDigits, waLines.join('\n'));
    setTeamModalWhatsappHref(waHref);

    const openedTab = window.open(waHref, '_blank', 'noopener,noreferrer');
    if (!openedTab) {
      window.location.assign(waHref);
    }

    setTeamModalSubmitting(true);
    try {
      await dispatchEnquiryPayload({
        formType: 'join-network',
        joinMode: 'Team',
        name: teamModalName.trim(),
        mobile: teamModalMobile.trim(),
        areaOfInterest: form.areaOfInterest,
        preferredCadre: teamModalSelected.trim(),
        teamName: teamModalOption === 'own-team' ? teamModalOwnTeamName.trim() : '',
        teamSize: teamModalOption === 'own-team' ? teamModalOwnTeamSize.trim() : '',
        message: [
          `Join with Team — ${optionLabel}`,
          teamModalSelected.trim() ? `Selected: ${teamModalSelected.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' | '),
      });
    } catch {
      // WhatsApp redirect already launched synchronously on user click
    } finally {
      setTeamModalSubmitting(false);
      setTeamModalStep('submitted');
    }
  };

  const [form, setForm] = useState<JoinFormState>({
    preferredCadre: '',
    name: '',
    mobile: '',
    email: '',
    areaOfInterest: activeTracks[0].title,
    message: '',
  });
  const [touched, setTouched] = useState<Partial<Record<JoinKey, boolean>>>({});
  const [errors, setErrors] = useState<JoinErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitMode, setSubmitMode] = useState<null | SubmissionResult | 'error'>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const computeErrors = (nextForm: JoinFormState): JoinErrors => {
    const next: JoinErrors = {};
    if (!nextForm.name.trim() || nextForm.name.trim().length < 2) {
      next.name = 'Please enter your name.';
    }
    const cleanPhone = nextForm.mobile.replace(/[\s\-()]/g, '');
    if (!cleanPhone || !/^\+?\d{10,15}$/.test(cleanPhone)) {
      next.mobile = 'Please enter a valid 10-digit mobile number.';
    }
    const trimmedEmail = nextForm.email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      next.email = 'Please enter a valid email address.';
    }
    if (!nextForm.message.trim() || nextForm.message.trim().length < 5) {
      next.message = 'Please enter your query or message.';
    }
    return next;
  };

  const handleFieldChange = (field: keyof JoinFormState, value: string) => {
    const nextForm = { ...form, [field]: value } as JoinFormState;
    setForm(nextForm);
    if (field === 'name' || field === 'mobile' || field === 'email' || field === 'message') {
      if (touched[field]) {
        const nextErrs = computeErrors(nextForm);
        setErrors((prev) => ({ ...prev, [field]: nextErrs[field] }));
      }
    }
  };

  const handleFieldBlur = (field: JoinKey) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextErrs = computeErrors(form);
    setErrors((prev) => ({ ...prev, [field]: nextErrs[field] }));
  };

  const handleSelectCadreForApply = (cadre: string) => {
    setForm((prev) => ({ ...prev, preferredCadre: cadre }));
    setSelectedStep(null);
    const formEl = document.getElementById('join-guided-panel');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const buildJoinWhatsAppMessage = (nextForm: JoinFormState) =>
    [
      'Hi Grace SRK Builders & Developers, I have a query from the Join With Us page.',
      ...(nextForm.areaOfInterest ? [`Topic: ${nextForm.areaOfInterest}`] : []),
      ...(nextForm.preferredCadre ? [`Reference Cadre: ${nextForm.preferredCadre}`] : []),
      `Name: ${nextForm.name.trim()}`,
      `Phone: ${nextForm.mobile.trim()}`,
      ...(nextForm.email.trim() ? [`Email: ${nextForm.email.trim()}`] : []),
      `Query: ${nextForm.message.trim()}`,
    ].join('\n');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      name: true,
      mobile: true,
      email: Boolean(form.email.trim()),
      message: true,
    });
    const nextErrors = computeErrors(form);
    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    const waMessage = buildJoinWhatsAppMessage(form);
    const waHref = formatDirectWhatsAppHref(activeWhatsappDigits, waMessage);
    setLastWhatsappHref(waHref);

    const openedTab = window.open(waHref, '_blank', 'noopener,noreferrer');
    if (!openedTab) {
      window.location.assign(waHref);
    }

    setSubmitting(true);
    try {
      await dispatchEnquiryPayload({
        formType: 'join-network',
        joinMode: 'Individual',
        name: form.name.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        areaOfInterest: form.areaOfInterest,
        preferredCadre: form.preferredCadre,
        message: form.message.trim(),
      });
      setSubmitMode('live-sent');
    } catch (err) {
      setSubmitMode('error');
      setServerError(err instanceof Error ? err.message : 'Unable to record details.');
    } finally {
      setSubmitting(false);
    }
  };

  const getInputClass = (field?: JoinKey) =>
    `w-full px-4 py-3 bg-[#F9FBFD] border text-[#1C2733] text-[14px] rounded-xl placeholder:text-[#55565A]/55 focus:bg-white focus:outline-none focus:ring-2 transition-all ${
      field && errors[field]
        ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
        : 'border-[#D4DDE7] hover:border-[#1264A0]/45 focus:border-[#1264A0] focus:ring-[#1264A0]/15'
    }`;

  return (
    <div>
      {/* Header */}
      <section className="bg-white border-b border-[#E2E8EF] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-6 h-[2px] bg-[#20B7D5]" aria-hidden="true" />
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              {joinCms?.eyebrow || 'Collaborate & Connect'}
            </p>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#1C2733] leading-[1.14]">
            {joinCms?.headline || 'Grow With Grace SRK.'}
          </h1>
          <p className="text-[16px] leading-relaxed text-[#55565A] max-w-2xl">
            {joinCms?.supportingText ||
              'Connect with Grace SRK and explore opportunities to build meaningful relationships in land development across Visakhapatnam.'}
          </p>
        </div>
      </section>

      {/* Ascending Staircase Hierarchy Section */}
      {commissionSteps.length > 0 && (
        <section
          id="commission-hierarchy-section"
          aria-labelledby="commission-hierarchy-heading"
          className="scroll-mt-24 bg-gradient-to-b from-white via-[#F4F8FC] to-[#F7F9FB] border-b border-[#E2E8EF] pt-16 pb-10 sm:pt-20 sm:pb-14"
        >
          <style>{`
            .grace-stair-row {
              width: 100%;
            }
            .grace-stair-step {
              width: 100%;
              margin-left: 0;
            }
            @media (min-width: 640px) {
              .grace-stair-step {
                width: 54%;
                margin-left: calc(var(--step-frac, 0) * 46%);
              }
            }
            @media (min-width: 1024px) {
              .grace-stair-step {
                width: 34%;
                margin-left: calc(var(--step-frac, 0) * 66%);
              }
            }
            @media (min-width: 1280px) {
              .grace-stair-step {
                width: 31%;
                margin-left: calc(var(--step-frac, 0) * 69%);
              }
            }
          `}</style>

          <div className="w-full space-y-6">
            <div className="text-center space-y-2.5 max-w-xl mx-auto px-4">
              <p className="text-[12px] sm:text-[13px] font-bold uppercase tracking-[0.2em] text-[#1264A0]">
                {commissionSubheading}
              </p>
              <h2
                id="commission-hierarchy-heading"
                className="font-heading text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-[-0.02em] text-[#0B2545]"
              >
                {commissionHeading}
              </h2>
              <p className="text-[13.5px] sm:text-[14px] text-[#55565A] max-w-md mx-auto leading-relaxed">
                Click the circular{' '}
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#1264A0] text-[#1264A0] align-middle mx-0.5 text-[11px] font-bold">
                  i
                </span>{' '}
                icon on any step to view its member directory.
              </p>
            </div>

            {/* Balanced Full-Width Staircase Stage With Clean Left & Right Side Gaps */}
            <div className="w-full px-0 sm:px-8 lg:px-14 xl:px-20">
              <div className="relative overflow-hidden w-full bg-white border-y sm:rounded-2xl sm:border border-[#DCE6F2] shadow-[0_18px_46px_-24px_rgba(11,37,69,0.2)] pt-4 pb-4 sm:pt-6 sm:pb-7 px-[15px] sm:px-6 lg:px-8">
              {/* Subtle Architectural Blueprint Grid Background */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-45"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, #CBD9E8 1px, transparent 0)',
                  backgroundSize: '22px 22px',
                }}
              />

              {/* Top Stage Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4EAF1] pb-3.5 mb-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#12345A]">
                <span>S.No &amp; Designation Hierarchy</span>
                <span className="sm:hidden text-[#708198] font-semibold tracking-normal normal-case text-[12px]">
                  All {commissionSteps.length} Tiers · Step 1 to {commissionSteps.length}
                </span>
                <span className="hidden sm:inline text-[#708198] font-semibold tracking-normal normal-case text-[12px]">
                  Ascending Career Pathway ({commissionSteps.length} Tiers · Bottom-Left to Top-Right)
                </span>
              </div>

              <div className="relative z-10 w-full">
                {/* Mobile Compact Career Climb & Arrow Strip (<640px) */}
                <div className="sm:hidden mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#DCE7F3] bg-[#F6FAFE] px-3.5 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative h-16 w-9 shrink-0 overflow-visible">
                      <img
                        src="/images/join-staircase-climber.webp"
                        alt="Professional stepping up career hierarchy toward Executive Director"
                        width={328}
                        height={720}
                        loading="lazy"
                        className="h-full w-full object-contain drop-shadow-[0_4px_8px_rgba(11,37,69,0.22)]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#1264A0]">
                        Step 1 → Step {commissionSteps.length}
                      </p>
                      <p className="text-[12px] font-semibold text-[#12345A] leading-snug">
                        Climb from {commissionSteps[0]?.cadre || 'S.M'} to peak{' '}
                        {commissionSteps[commissionSteps.length - 1]?.cadre || 'E.D'}
                      </p>
                    </div>
                  </div>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 64 40"
                    className="h-9 w-12 shrink-0 text-[#1264A0]"
                  >
                    <defs>
                      <marker
                        id="mobClimbArrow"
                        markerWidth="6"
                        markerHeight="6"
                        refX="4"
                        refY="3"
                        orient="auto"
                      >
                        <path d="M0,0 L6,3 L0,6 Z" fill="#12345A" />
                      </marker>
                    </defs>
                    <path
                      d="M6 34 L54 7"
                      fill="none"
                      stroke="#20B7D5"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="4 4"
                      markerEnd="url(#mobClimbArrow)"
                    />
                    <path
                      d="M16 36 L58 13"
                      fill="none"
                      stroke="#1264A0"
                      strokeWidth="2"
                      strokeLinecap="round"
                      markerEnd="url(#mobClimbArrow)"
                    />
                  </svg>
                </div>

                {/* Desktop & Tablet Upper-Left Progression Context (clear of bottom-left climber figure) */}
                <div className="hidden lg:flex flex-col gap-2 max-w-[330px] rounded-2xl border border-[#DCE7F3] bg-[#F6FAFE]/95 px-5 py-3.5 shadow-xs lg:absolute lg:left-[18.5%] lg:top-2 z-20 pointer-events-none">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-2 w-2 rounded-full bg-[#20B7D5]" />
                    <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#1264A0]">
                      Growth Progression · Level 1 → {commissionSteps.length}
                    </span>
                  </div>
                  <p className="text-[12.5px] font-medium text-[#172B42] leading-snug">
                    Advance step-by-step from{' '}
                    <span className="font-semibold text-[#12345A]">
                      {commissionSteps[0]?.cadre || 'Sales Manager'}
                    </span>{' '}
                    to{' '}
                    <span className="font-semibold text-[#12345A]">
                      {commissionSteps[commissionSteps.length - 1]?.cadre || 'Executive Director'}
                    </span>
                    .
                  </p>
                  <span className="text-[11px] text-[#708198]">
                    Select any step&apos;s <strong className="text-[#1264A0]">(i)</strong> badge to inspect members.
                  </span>
                </div>

                {/* Ascending Career Trajectory Arrows Flowing From Steps 1-2 Upward Toward Executive Director (Desktop lg+) */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 1000 440"
                  preserveAspectRatio="none"
                  className="pointer-events-none hidden lg:block absolute inset-0 h-full w-full z-20"
                >
                  <defs>
                    <linearGradient id="stairTrajectoryGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#20B7D5" stopOpacity="0.85" />
                      <stop offset="55%" stopColor="#1264A0" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#12345A" stopOpacity="0.98" />
                    </linearGradient>
                    <marker
                      id="stairMainArrowHead"
                      markerWidth="9"
                      markerHeight="9"
                      refX="6"
                      refY="4.5"
                      orient="auto"
                    >
                      <path d="M0,1 L8,4.5 L0,8 L2,4.5 Z" fill="#12345A" />
                    </marker>
                    <marker
                      id="stairSubArrowHead"
                      markerWidth="7"
                      markerHeight="7"
                      refX="5"
                      refY="3.5"
                      orient="auto"
                    >
                      <path d="M0,0.8 L6.5,3.5 L0,6.2 L1.6,3.5 Z" fill="#20B7D5" />
                    </marker>
                  </defs>

                  {/* Primary Dashed Ascension Vector Starting Ahead of Climber (Steps 1-2) to Peak Step 8 */}
                  <path
                    d="M 142 332 L 664 26"
                    fill="none"
                    stroke="url(#stairTrajectoryGrad)"
                    strokeWidth="3"
                    strokeDasharray="8 6"
                    strokeLinecap="round"
                    markerEnd="url(#stairMainArrowHead)"
                  />

                  {/* Secondary Parallel Upward Momentum Arrows Rising Along the Steps */}
                  <path
                    d="M 178 270 L 352 168"
                    fill="none"
                    stroke="#20B7D5"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    markerEnd="url(#stairSubArrowHead)"
                  />
                  <path
                    d="M 384 150 L 560 47"
                    fill="none"
                    stroke="#20B7D5"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    markerEnd="url(#stairSubArrowHead)"
                  />
                </svg>

                {/* Stepped Rows: Clean 15px Side Gaps & One-by-One Stack on Mobile (<640px), Connected Staircase on sm+ */}
                <div
                  data-testid="commission-staircase"
                  className="relative z-10 flex flex-col sm:flex-col-reverse gap-2 sm:gap-0 w-full sm:border-b-2 sm:border-[#C7D7EA]"
                >
                  {/* Realistic Professional Standing on Step 1 & Stepping Onto Step 2 Looking Up at Step 8 (Desktop lg+) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden lg:block absolute left-[0.8%] xl:left-[1.1%] bottom-[12.5%] h-[93%] z-30 select-none"
                  >
                    <img
                      src="/images/join-staircase-climber.webp"
                      alt="Business executive stepping from first step onto second step looking up toward Executive Director"
                      width={328}
                      height={720}
                      loading="lazy"
                      className="h-full w-auto max-w-none object-contain object-bottom drop-shadow-[0_12px_18px_rgba(11,37,69,0.22)]"
                    />
                  </div>
                  {commissionSteps.map((step, idx) => {
                    const total = commissionSteps.length;
                    const frac = total > 1 ? idx / (total - 1) : 0;

                    return (
                      <div
                        key={step.id}
                        className="grace-stair-row relative flex items-stretch"
                      >
                        {/* Architectural Plinth Backing Under Right Overhang */}
                        <div
                          aria-hidden="true"
                          style={{
                            left: `calc(${frac} * 69% + 14%)`,
                          }}
                          className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 bg-gradient-to-r from-[#DCE8F6]/90 via-[#E8F1FB]/75 to-[#F4F8FD]/45 border-t border-[#C8DAEE]"
                        />

                        <div
                          data-testid={`stair-step-${idx + 1}`}
                          style={{ '--step-frac': frac } as React.CSSProperties}
                          className="grace-stair-step relative z-10 transition-all duration-200"
                        >
                          <div className="relative flex items-center justify-between gap-2.5 rounded-lg sm:rounded-md border border-[#1E5088] border-t-[#2A629F] border-b-[#0B223D] border-l-[4px] border-l-[#31C6E8] bg-[#12345A] hover:bg-[#164B78] px-4 py-3.5 shadow-[0_8px_18px_-10px_rgba(11,37,69,0.5)] transition-colors">
                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/15 border border-white/30 text-[12px] font-extrabold text-white shadow-inner">
                                {step.sNo}
                              </span>
                              <span className="font-heading text-[12.5px] xl:text-[13.5px] font-bold tracking-wide leading-tight break-words !text-white">
                                {step.cadre}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedStep(step)}
                              aria-label={`View members for ${step.cadre}`}
                              title={`View ${step.cadre} members`}
                              data-testid={`stair-info-btn-${idx + 1}`}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/65 bg-white/15 text-white hover:bg-white hover:text-[#12345A] focus:outline-none focus:ring-2 focus:ring-white/70 transition-all cursor-pointer"
                            >
                              <Info className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Rules & Regulations + Join as Individual / Join as a Team + Direct & Guided WhatsApp Flow */}
      <section id="join-application-form" className="bg-[#F7F9FB] py-14 sm:py-16 scroll-mt-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {rulesItems.length > 0 && (
            <div
              data-testid="join-rules-section"
              className="rounded-3xl bg-white border border-[#DCE6F2] p-6 sm:p-8 shadow-[0_12px_32px_-16px_rgba(18,52,90,0.12)] space-y-5"
            >
              <div className="flex items-center gap-3 border-b border-[#E2E8EF] pb-4">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF6FC] text-[#1264A0]">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                    Team &amp; Partner Guidelines
                  </p>
                  <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#1C2733]">
                    {rulesHeading}
                  </h2>
                </div>
              </div>

              <ul className="space-y-3">
                {rulesItems.map((rule, rIdx) => (
                  <li
                    key={`${rIdx}-${rule.slice(0, 20)}`}
                    className="flex items-start gap-3 text-[14.5px] sm:text-[15px] leading-relaxed text-[#2D3748]"
                  >
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#12345A] text-[11px] font-bold text-white">
                      {rIdx + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Two Top Collaboration Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Join as Individual */}
            <div className="rounded-3xl bg-white border border-[#DCE6F2] p-6 sm:p-8 shadow-[0_12px_32px_-16px_rgba(18,52,90,0.12)] flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF6FC] text-[#1264A0]">
                  <User className="w-5 h-5" />
                </div>
                <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  Join as Individual
                </h2>
                <p className="text-[14.5px] text-[#55565A] leading-relaxed">
                  Looking to start your journey solo? We provide the platform and mentorship you
                  need to succeed.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={openJoinAsIndividualPopup}
                  data-testid="direct-individual-whatsapp"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Join as Individual</span>
                </button>
              </div>
            </div>

            {/* Join as a Team */}
            <div className="rounded-3xl bg-white border border-[#DCE6F2] p-6 sm:p-8 shadow-[0_12px_32px_-16px_rgba(18,52,90,0.12)] flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#12345A] text-white">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  Join as a Team
                </h2>
                <p className="text-[14.5px] text-[#55565A] leading-relaxed">
                  Join in a team or bring your own team to discuss collaboration opportunities with Grace SRK.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={openJoinWithTeamPopup}
                  data-testid="join-with-team-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#12345A] hover:bg-[#0B2545] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Join with Team</span>
                </button>
              </div>
            </div>
          </div>

          {/* Query Form Card */}
          <div
            id="join-guided-panel"
            className="max-w-3xl mx-auto rounded-3xl bg-white border border-[#E2E8EF] shadow-[0_12px_36px_-14px_rgba(18,52,90,0.12)] overflow-hidden scroll-mt-24"
          >
            <div
              className="h-1.5 bg-gradient-to-r from-[#1264A0] via-[#20B7D5] to-[#1264A0]"
              aria-hidden="true"
            />
            <div className="p-6 sm:p-10 space-y-6">
              <div className="pb-5 border-b border-[#E2E8EF] space-y-2">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#20B7D5]" aria-hidden="true" />
                  Query Form
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  Submit Your Query
                </h2>
                <p className="text-[14px] text-[#55565A]">
                  Have a question about joining, partnerships, or commissions? Send us your query and connect directly.
                </p>
              </div>

              {!applicationsOpen ? (
                <div className="rounded-2xl bg-[#F7F9FB] border border-[#E2E8EF] p-6 sm:p-8 text-[14px] text-[#55565A] leading-relaxed">
                  Online queries are currently paused. Please reach out directly via the Contact page or direct WhatsApp above.
                </div>
              ) : submitMode === 'live-sent' && lastWhatsappHref ? (
                <div
                  data-testid="join-submit-success"
                  className="rounded-2xl bg-[#F7F9FB] border border-[#1264A0]/25 p-6 sm:p-8 space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#1264A0] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                        Query Submitted
                      </h3>
                      <p className="text-[14px] text-[#55565A] mt-1 leading-relaxed">
                        Thank you, <strong>{form.name}</strong> ({form.mobile}). Your query has been recorded. You can also continue directly on WhatsApp below.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={lastWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="join-whatsapp-redirect-link"
                      className="inline-flex items-center gap-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Open WhatsApp Chat</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitMode(null);
                        setTouched({});
                        setForm((prev) => ({ ...prev, message: '' }));
                      }}
                      className="inline-flex items-center px-4 py-2 rounded-full border border-[#1264A0]/30 bg-white text-[13px] font-semibold text-[#1264A0] hover:bg-[#1264A0] hover:text-white transition-colors cursor-pointer"
                    >
                      Send Another Query
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  {submitMode === 'error' && serverError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-[13px] text-red-800"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{serverError}</span>
                    </div>
                  )}

                  {form.preferredCadre && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EEF6FC] border border-[#BAE6FD] px-4 py-2.5 text-[12.5px] text-[#12345A]">
                      <span>
                        Selected Reference Cadre: <strong>{form.preferredCadre}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, preferredCadre: '' }))}
                        className="text-[12px] font-semibold text-[#1264A0] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    <div>
                      <label
                        htmlFor="join-name"
                        className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                      >
                        Your Name <span className="text-[#1264A0]">*</span>
                      </label>
                      <input
                        id="join-name"
                        type="text"
                        value={form.name}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        onBlur={() => handleFieldBlur('name')}
                        aria-invalid={Boolean(errors.name)}
                        placeholder="Enter your full name"
                        className={getInputClass('name')}
                      />
                      {errors.name && (
                        <p role="alert" className="text-[12px] text-red-700 mt-1.5">
                          {errors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="join-mobile"
                        className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                      >
                        Phone Number <span className="text-[#1264A0]">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#708198] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="join-mobile"
                          type="tel"
                          value={form.mobile}
                          onChange={(e) => handleFieldChange('mobile', e.target.value)}
                          onBlur={() => handleFieldBlur('mobile')}
                          aria-invalid={Boolean(errors.mobile)}
                          placeholder="+91 9XXXXXXXXX"
                          className={`${getInputClass('mobile')} pl-10`}
                        />
                      </div>
                      {errors.mobile && (
                        <p role="alert" className="text-[12px] text-red-700 mt-1.5">
                          {errors.mobile}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    <div>
                      <label
                        htmlFor="join-email"
                        className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                      >
                        Email Address (Optional)
                      </label>
                      <input
                        id="join-email"
                        type="email"
                        value={form.email}
                        onChange={(e) => handleFieldChange('email', e.target.value)}
                        onBlur={() => handleFieldBlur('email')}
                        aria-invalid={Boolean(errors.email)}
                        placeholder="name@example.com"
                        className={getInputClass('email')}
                      />
                      {errors.email && (
                        <p role="alert" className="text-[12px] text-red-700 mt-1.5">
                          {errors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="join-interest"
                        className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                      >
                        Query Topic
                      </label>
                      <div className="relative">
                        <select
                          id="join-interest"
                          value={form.areaOfInterest}
                          onChange={(e) => handleFieldChange('areaOfInterest', e.target.value)}
                          className={`${getInputClass()} appearance-none pr-10 cursor-pointer`}
                        >
                          {activeTracks.map((t) => (
                            <option key={t.id} value={t.title}>
                              {t.title}
                            </option>
                          ))}
                          <option value="General Query">General Query</option>
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-[#55565A] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="join-msg"
                      className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                    >
                      Your Query / Message <span className="text-[#1264A0]">*</span>
                    </label>
                    <textarea
                      id="join-msg"
                      rows={4}
                      value={form.message}
                      onChange={(e) => handleFieldChange('message', e.target.value)}
                      onBlur={() => handleFieldBlur('message')}
                      aria-invalid={Boolean(errors.message)}
                      placeholder="Write your query, preferred Visakhapatnam location, or question for the Grace SRK team..."
                      className={`${getInputClass('message')} rounded-2xl resize-y`}
                    />
                    {errors.message && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1.5">
                        {errors.message}
                      </p>
                    )}
                  </div>

                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      data-testid="join-submit-whatsapp-btn"
                      className="group inline-flex w-full sm:w-auto items-center justify-center gap-2.5 px-7 py-3.5 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] disabled:opacity-60 text-white text-[14px] font-semibold rounded-full shadow-sm hover:shadow transition-all cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Sending Query...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          <span>Send Query &amp; Continue on WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Join as Individual Modal Popup */}
      {indivModalOpen && (
        <div
          data-testid="join-individual-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2545]/65 backdrop-blur-xs p-4"
          onClick={() => setIndivModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-individual-modal-title"
            data-testid="join-individual-modal"
            className="w-full max-w-lg rounded-3xl bg-white border border-[#DCE6F2] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0B2545] via-[#12345A] to-[#1677C8] px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9DE0FF]">
                  <User className="w-3.5 h-3.5" />
                  Solo Collaboration
                </span>
                <h3
                  id="join-individual-modal-title"
                  className="font-heading text-lg sm:text-xl font-bold tracking-tight text-white"
                >
                  {indivModalStep === 'form' ? 'Join as Individual' : 'Request Ready on WhatsApp'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIndivModalOpen(false)}
                aria-label="Close Join as Individual popup"
                data-testid="join-individual-modal-close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-7 overflow-y-auto flex-1">
              {indivModalStep === 'form' ? (
                <form onSubmit={handleIndivModalSubmit} noValidate className="space-y-4">
                  <div>
                    <label
                      htmlFor="indiv-modal-name"
                      className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                    >
                      Your Name <span className="text-[#1264A0]">*</span>
                    </label>
                    <input
                      id="indiv-modal-name"
                      type="text"
                      value={indivModalName}
                      onChange={(e) => {
                        setIndivModalName(e.target.value);
                        if (indivModalErrors.name) {
                          setIndivModalErrors((prev) => ({ ...prev, name: undefined }));
                        }
                      }}
                      placeholder="Enter your full name"
                      className={`w-full px-4 py-2.5 bg-[#F9FBFD] border text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:ring-2 ${
                        indivModalErrors.name
                          ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                          : 'border-[#D4DDE7] focus:border-[#1264A0] focus:ring-[#1264A0]/15'
                      }`}
                    />
                    {indivModalErrors.name && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1">
                        {indivModalErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="indiv-modal-mobile"
                      className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                    >
                      Phone Number <span className="text-[#1264A0]">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#708198] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="indiv-modal-mobile"
                        type="tel"
                        value={indivModalMobile}
                        onChange={(e) => {
                          setIndivModalMobile(e.target.value);
                          if (indivModalErrors.mobile) {
                            setIndivModalErrors((prev) => ({ ...prev, mobile: undefined }));
                          }
                        }}
                        placeholder="+91 9XXXXXXXXX"
                        className={`w-full pl-10 pr-4 py-2.5 bg-[#F9FBFD] border text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:ring-2 ${
                          indivModalErrors.mobile
                            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                            : 'border-[#D4DDE7] focus:border-[#1264A0] focus:ring-[#1264A0]/15'
                        }`}
                      />
                    </div>
                    {indivModalErrors.mobile && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1">
                        {indivModalErrors.mobile}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="indiv-modal-email"
                      className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                    >
                      Mail / Email Address (Optional)
                    </label>
                    <input
                      id="indiv-modal-email"
                      type="email"
                      value={indivModalEmail}
                      onChange={(e) => {
                        setIndivModalEmail(e.target.value);
                        if (indivModalErrors.email) {
                          setIndivModalErrors((prev) => ({ ...prev, email: undefined }));
                        }
                      }}
                      placeholder="name@example.com (optional)"
                      className={`w-full px-4 py-2.5 bg-[#F9FBFD] border text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:ring-2 ${
                        indivModalErrors.email
                          ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                          : 'border-[#D4DDE7] focus:border-[#1264A0] focus:ring-[#1264A0]/15'
                      }`}
                    />
                    {indivModalErrors.email && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1">
                        {indivModalErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="indiv-modal-content"
                      className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                    >
                      Content / Message (Optional)
                    </label>
                    <textarea
                      id="indiv-modal-content"
                      rows={3}
                      value={indivModalContent}
                      onChange={(e) => setIndivModalContent(e.target.value)}
                      placeholder="Share your message, background, or preferred Visakhapatnam corridor (optional)..."
                      className="w-full px-4 py-2.5 bg-[#F9FBFD] border border-[#D4DDE7] text-[#1C2733] text-[14px] rounded-2xl resize-y focus:bg-white focus:border-[#1264A0] focus:outline-none focus:ring-2 focus:ring-[#1264A0]/15"
                    />
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-[#E4EAF1]">
                    <button
                      type="button"
                      onClick={() => setIndivModalOpen(false)}
                      className="px-4 py-2.5 rounded-full border border-[#D4DDE7] bg-white text-[13px] font-semibold text-[#55565A] hover:bg-[#F0F4F8] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={indivModalSubmitting}
                      data-testid="indiv-popup-submit-whatsapp-btn"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] disabled:opacity-60 px-6 py-2.5 text-[13.5px] font-semibold text-white shadow-sm cursor-pointer transition-colors"
                    >
                      {indivModalSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Opening WhatsApp...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Submit &amp; Continue on WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                indivModalWhatsappHref && (
                  <div data-testid="indiv-popup-submit-success" className="space-y-4 py-2">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-6 h-6 text-[#1264A0] shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <h4 className="font-heading text-xl font-bold text-[#1C2733]">
                          Details Sent &amp; WhatsApp Ready
                        </h4>
                        <p className="text-[14px] text-[#55565A] leading-relaxed">
                          Thank you, <strong>{indivModalName}</strong> ({indivModalMobile}).
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <a
                        href={indivModalWhatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Open WhatsApp Chat</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setIndivModalOpen(false)}
                        className="inline-flex items-center px-4 py-2.5 rounded-full border border-[#DCE5EF] bg-white text-[13px] font-semibold text-[#1C2733] hover:bg-[#F4F8FC] cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Join with Team Modal Popup */}
      {teamModalOpen && (
        <div
          data-testid="join-team-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2545]/65 backdrop-blur-xs p-4"
          onClick={() => setTeamModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-team-modal-title"
            data-testid="join-team-modal"
            className="w-full max-w-2xl rounded-3xl bg-white border border-[#DCE6F2] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0B2545] via-[#12345A] to-[#1677C8] px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9DE0FF]">
                  <Users className="w-3.5 h-3.5" />
                  Join as a Team
                </span>
                <h3
                  id="join-team-modal-title"
                  className="font-heading text-lg sm:text-xl font-bold tracking-tight text-white"
                >
                  {teamModalStep === 'choose'
                    ? 'Choose How You Want to Join'
                    : teamModalStep === 'details'
                      ? teamModalOption === 'own-team'
                        ? 'Join With Your Own Team'
                        : 'Join in a Team'
                      : 'Request Ready on WhatsApp'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTeamModalOpen(false)}
                aria-label="Close Join with Team popup"
                data-testid="join-team-modal-close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-7 overflow-y-auto flex-1">
              {teamModalStep === 'choose' && (
                <div className="space-y-5">
                  <p className="text-[14.5px] text-[#55565A] leading-relaxed">
                    Select whether you would like to join in an existing Grace SRK team or join
                    alongside your own team.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => selectTeamPopupOption('join-in-team')}
                      data-testid="popup-choice-join-in-team"
                      className="group rounded-2xl border border-[#DCE6F2] bg-[#F8FBFF] hover:border-[#1264A0] hover:bg-white p-5 text-left transition-all shadow-xs hover:shadow-md cursor-pointer space-y-2.5"
                    >
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#1264A0] text-white">
                        <UserCheck className="w-5 h-5" />
                      </span>
                      <span className="block font-heading text-lg font-bold text-[#12345A]">
                        Join in a Team
                      </span>
                      <span className="block text-[13px] text-[#55565A] leading-relaxed">
                        Join under an existing team leader or designation from the Grace SRK roster.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => selectTeamPopupOption('own-team')}
                      data-testid="popup-choice-own-team"
                      className="group rounded-2xl border border-[#DCE6F2] bg-[#F8FBFF] hover:border-[#12345A] hover:bg-white p-5 text-left transition-all shadow-xs hover:shadow-md cursor-pointer space-y-2.5"
                    >
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#12345A] text-white">
                        <Users className="w-5 h-5" />
                      </span>
                      <span className="block font-heading text-lg font-bold text-[#12345A]">
                        Join With Your Own Team
                      </span>
                      <span className="block text-[13px] text-[#55565A] leading-relaxed">
                        Collaborate with your own sales associates and choose any team member or
                        designation to connect with.
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {teamModalStep === 'details' && (
                <form onSubmit={handleTeamModalSubmit} noValidate className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F4F8FC] border border-[#DCE7F3] px-4 py-2.5">
                    <span className="text-[13px] font-semibold text-[#12345A]">
                      Selected:{' '}
                      <strong>
                        {teamModalOption === 'own-team'
                          ? 'Join With Your Own Team'
                          : 'Join in a Team'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setTeamModalStep('choose')}
                      className="text-[12.5px] font-semibold text-[#1264A0] hover:underline cursor-pointer"
                    >
                      Change Option
                    </button>
                  </div>

                  {/* Name & Number */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="team-modal-name"
                        className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                      >
                        Your Name <span className="text-[#1264A0]">*</span>
                      </label>
                      <input
                        id="team-modal-name"
                        type="text"
                        value={teamModalName}
                        onChange={(e) => {
                          setTeamModalName(e.target.value);
                          if (teamModalErrors.name) {
                            setTeamModalErrors((prev) => ({ ...prev, name: undefined }));
                          }
                        }}
                        placeholder="Enter your full name"
                        className={`w-full px-4 py-2.5 bg-[#F9FBFD] border text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:ring-2 ${
                          teamModalErrors.name
                            ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                            : 'border-[#D4DDE7] focus:border-[#1264A0] focus:ring-[#1264A0]/15'
                        }`}
                      />
                      {teamModalErrors.name && (
                        <p role="alert" className="text-[12px] text-red-700 mt-1">
                          {teamModalErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="team-modal-mobile"
                        className="block text-[13px] font-semibold text-[#1C2733] mb-1.5"
                      >
                        Phone Number <span className="text-[#1264A0]">*</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#708198] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="team-modal-mobile"
                          type="tel"
                          value={teamModalMobile}
                          onChange={(e) => {
                            setTeamModalMobile(e.target.value);
                            if (teamModalErrors.mobile) {
                              setTeamModalErrors((prev) => ({ ...prev, mobile: undefined }));
                            }
                          }}
                          placeholder="+91 9XXXXXXXXX"
                          className={`w-full pl-10 pr-4 py-2.5 bg-[#F9FBFD] border text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:outline-none focus:ring-2 ${
                            teamModalErrors.mobile
                              ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                              : 'border-[#D4DDE7] focus:border-[#1264A0] focus:ring-[#1264A0]/15'
                          }`}
                        />
                      </div>
                      {teamModalErrors.mobile && (
                        <p role="alert" className="text-[12px] text-red-700 mt-1">
                          {teamModalErrors.mobile}
                        </p>
                      )}
                    </div>
                  </div>

                  {teamModalOption === 'own-team' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="team-modal-own-name"
                          className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                        >
                          Your Team / Agency Name (Optional)
                        </label>
                        <input
                          id="team-modal-own-name"
                          type="text"
                          value={teamModalOwnTeamName}
                          onChange={(e) => setTeamModalOwnTeamName(e.target.value)}
                          placeholder="e.g. Vizag Property Team"
                          className="w-full px-4 py-2.5 bg-[#F9FBFD] border border-[#D4DDE7] text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:border-[#1264A0] focus:outline-none focus:ring-2 focus:ring-[#1264A0]/15"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="team-modal-own-size"
                          className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                        >
                          Team Size (Optional)
                        </label>
                        <input
                          id="team-modal-own-size"
                          type="text"
                          value={teamModalOwnTeamSize}
                          onChange={(e) => setTeamModalOwnTeamSize(e.target.value)}
                          placeholder="e.g. 5 members / 10+ associates"
                          className="w-full px-4 py-2.5 bg-[#F9FBFD] border border-[#D4DDE7] text-[#1C2733] text-[14px] rounded-xl focus:bg-white focus:border-[#1264A0] focus:outline-none focus:ring-2 focus:ring-[#1264A0]/15"
                        />
                      </div>
                    </div>
                  )}

                  {/* Select Anyone From Given Team & Designation Data */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-[13px] font-semibold text-[#1C2733]">
                        Select Anyone From the Given Team &amp; Cadre Data{' '}
                        <span className="text-[#1264A0]">*</span>
                      </label>
                      {teamModalSelected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF6FC] border border-[#BAE6FD] px-3 py-0.5 text-[11.5px] font-semibold text-[#1264A0]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="truncate max-w-[230px]">{teamModalSelected}</span>
                        </span>
                      )}
                    </div>

                    {teamModalErrors.selection && (
                      <p role="alert" className="text-[12px] text-red-700">
                        {teamModalErrors.selection}
                      </p>
                    )}

                    <div
                      data-testid="popup-directory-list"
                      className="space-y-2.5 max-h-60 overflow-y-auto rounded-2xl border border-[#DCE6F2] bg-[#F8FBFF] p-3"
                    >
                      {commissionSteps.map((step) => {
                        const cadreValue = `${step.sNo}. ${step.cadre}`;
                        const isCadreSelected = teamModalSelected === cadreValue;
                        return (
                          <div
                            key={step.id}
                            className="rounded-xl bg-white border border-[#DCE6F2] p-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-heading text-[12.5px] font-bold text-[#12345A]">
                                {step.sNo}. {step.cadre}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setTeamModalSelected(cadreValue);
                                  setTeamModalErrors((prev) => ({
                                    ...prev,
                                    selection: undefined,
                                  }));
                                }}
                                data-testid={`popup-select-cadre-${step.sNo}`}
                                className={`px-3 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                                  isCadreSelected
                                    ? 'bg-[#12345A] text-white'
                                    : 'bg-[#EEF6FC] text-[#1264A0] hover:bg-[#1264A0] hover:text-white'
                                }`}
                              >
                                {isCadreSelected ? 'Selected' : 'Select Cadre'}
                              </button>
                            </div>

                            {step.employees.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {step.employees.map((emp) => {
                                  const memberValue = `${emp.name} (${step.cadre})`;
                                  const isMemberSelected = teamModalSelected === memberValue;
                                  return (
                                    <button
                                      key={emp.id}
                                      type="button"
                                      onClick={() => {
                                        setTeamModalSelected(memberValue);
                                        setTeamModalErrors((prev) => ({
                                          ...prev,
                                          selection: undefined,
                                        }));
                                      }}
                                      data-testid={`popup-select-member-${step.sNo}-${emp.sNo}`}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-all cursor-pointer ${
                                        isMemberSelected
                                          ? 'border-[#1264A0] bg-[#1264A0] text-white'
                                          : 'border-[#DCE5EF] bg-[#F9FBFD] text-[#1C2733] hover:border-[#1264A0]'
                                      }`}
                                    >
                                      <UserCheck className="w-3.5 h-3.5" />
                                      <span>
                                        {emp.sNo}. {emp.name}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-[#E4EAF1]">
                    <button
                      type="button"
                      onClick={() => setTeamModalOpen(false)}
                      className="px-4 py-2.5 rounded-full border border-[#D4DDE7] bg-white text-[13px] font-semibold text-[#55565A] hover:bg-[#F0F4F8] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={teamModalSubmitting}
                      data-testid="popup-submit-whatsapp-btn"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] disabled:opacity-60 px-6 py-2.5 text-[13.5px] font-semibold text-white shadow-sm cursor-pointer transition-colors"
                    >
                      {teamModalSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Opening WhatsApp...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Submit &amp; Continue on WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {teamModalStep === 'submitted' && teamModalWhatsappHref && (
                <div data-testid="popup-submit-success" className="space-y-4 py-2">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#1264A0] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-heading text-xl font-bold text-[#1C2733]">
                        Details Sent &amp; WhatsApp Ready
                      </h4>
                      <p className="text-[14px] text-[#55565A] leading-relaxed">
                        Thank you, <strong>{teamModalName}</strong> ({teamModalMobile}). Selection:{' '}
                        <strong>{teamModalSelected}</strong>.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <a
                      href={teamModalWhatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Open WhatsApp Chat</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setTeamModalOpen(false)}
                      className="inline-flex items-center px-4 py-2.5 rounded-full border border-[#DCE5EF] bg-white text-[13px] font-semibold text-[#1C2733] hover:bg-[#F4F8FC] cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Member Details Popup */}
      {selectedStep && (
        <div
          data-testid="cadre-member-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2545]/60 backdrop-blur-xs p-4"
          onClick={() => setSelectedStep(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cadre-modal-title"
            data-testid="cadre-member-modal"
            className="w-full max-w-lg rounded-2xl bg-white border border-[#DCE6F2] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#0B2545] via-[#12345A] to-[#1677C8] px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#9DE0FF]">
                  <Award className="w-3.5 h-3.5" />
                  Step {selectedStep.sNo} · Members Directory
                </span>
                <h3
                  id="cadre-modal-title"
                  className="font-heading text-lg sm:text-xl font-bold tracking-tight text-white"
                >
                  {selectedStep.cadre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStep(null)}
                aria-label="Close member details popup"
                data-testid="cadre-modal-close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1">
              {selectedStep.employees.length === 0 ? (
                <div className="rounded-xl border border-[#E4EAF1] bg-[#F7FAFE] p-8 text-center">
                  <p className="text-[14.5px] font-semibold text-[#172B42]">
                    No members available
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#E2E8EF]">
                  <table className="w-full text-left border-collapse text-[14px]">
                    <thead>
                      <tr className="bg-[#F4F8FC] border-b border-[#E2E8EF] text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#12345A]">
                        <th className="py-3 px-4 w-24 border-r border-[#E2E8EF]">S.No</th>
                        <th className="py-3 px-4">Name</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8EF]">
                      {selectedStep.employees.map((emp, empIdx) => (
                        <tr key={emp.id} className="hover:bg-[#F9FBFD]">
                          <td className="py-3 px-4 font-bold text-[#1264A0] border-r border-[#E2E8EF]">
                            {empIdx + 1}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#1C2733]">{emp.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#E4EAF1] bg-[#F9FBFD] flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedStep(null)}
                className="px-4 py-2 rounded-full border border-[#D4DDE7] bg-white text-[13px] font-semibold text-[#55565A] hover:bg-[#F0F4F8] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleSelectCadreForApply(selectedStep.cadre)}
                className="px-5 py-2 rounded-full bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold cursor-pointer"
              >
                Apply Under This Cadre
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
