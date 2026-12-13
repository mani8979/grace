import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  Info,
  Send,
  Loader2,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import { joinOpportunities } from '../data/joinOpportunities';
import { useSiteData } from '../context/SiteDataContext';
import { PreparedSubmissionCard } from '../components/PreparedSubmissionCard';
import { ScrollReveal } from '../components/ScrollReveal';
import {
  validateContactBasics,
  dispatchEnquiryPayload,
  SubmissionResult,
} from '../utils/enquirySubmission';
import { usePageMeta } from '../utils/usePageMeta';

interface JoinFormState {
  name: string;
  mobile: string;
  email: string;
  areaOfInterest: string;
  experience: string;
  message: string;
}

type JoinKey = 'name' | 'mobile' | 'email' | 'message';
type JoinErrors = Partial<Record<JoinKey, string>>;

export function JoinPage() {
  usePageMeta({
    title: 'Join Grace SRK | Partnerships, Associates & Collaborations',
    description:
      'Connect with Grace SRK Builders & Developers to explore channel partner, sales associate, landowner collaboration, or land development opportunities in Visakhapatnam.',
  });

  const { settings } = useSiteData();
  const joinCms = settings?.join;
  const activeTracks =
    joinCms?.tracks && joinCms.tracks.length > 0 ? joinCms.tracks : joinOpportunities;
  const applicationsOpen = joinCms?.isApplicationsOpen ?? true;

  const formRef = useRef<HTMLDivElement | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(activeTracks[0].id);

  const [form, setForm] = useState<JoinFormState>({
    name: '',
    mobile: '',
    email: '',
    areaOfInterest: activeTracks[0].title,
    experience: '',
    message: '',
  });
  const [touched, setTouched] = useState<Partial<Record<JoinKey, boolean>>>({});
  const [errors, setErrors] = useState<JoinErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitMode, setSubmitMode] = useState<null | SubmissionResult | 'error'>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const activeTrack =
    activeTracks.find((t) => t.id === selectedTrackId) || activeTracks[0];

  const handleSelectTrack = (id: string, title: string, scroll = false) => {
    setSelectedTrackId(id);
    setForm((prev) => ({ ...prev, areaOfInterest: title }));
    if (scroll) {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const computeErrors = (nextForm: JoinFormState): JoinErrors => {
    const basic = validateContactBasics({
      name: nextForm.name,
      phone: nextForm.mobile,
      email: nextForm.email,
      message: nextForm.message,
    });
    const next: JoinErrors = {};
    if (basic.name) next.name = basic.name;
    if (basic.phone) next.mobile = basic.phone;
    if (basic.email) next.email = basic.email;
    if (basic.message) next.message = basic.message;
    return next;
  };

  const handleFieldChange = (field: keyof JoinFormState, value: string) => {
    const nextForm = { ...form, [field]: value };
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

  const buildJoinSummary = () =>
    [
      'Grace SRK — Join / Collaboration Enquiry',
      `Name: ${form.name.trim()}`,
      `Mobile: ${form.mobile.trim()}`,
      `Email: ${form.email.trim()}`,
      `Area of Interest: ${form.areaOfInterest}`,
      `Experience / Background: ${form.experience.trim() || 'Not specified'}`,
      `Message: ${form.message.trim()}`,
    ].join('\n');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, mobile: true, email: true, message: true });
    const nextErrors = computeErrors(form);
    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const outcome = await dispatchEnquiryPayload({
        formType: 'join-network',
        ...form,
      });
      setSubmitMode(outcome);
    } catch (err) {
      setSubmitMode('error');
      setServerError(err instanceof Error ? err.message : 'Unable to send submission.');
    } finally {
      setSubmitting(false);
    }
  };

  const getInputClass = (field?: JoinKey) =>
    `w-full px-3.5 py-2.5 bg-white border text-[#1C2733] text-[14px] rounded-[2px] placeholder:text-[#55565A]/55 focus:outline-none transition-colors ${
      field && errors[field]
        ? 'border-red-500 focus:border-red-600'
        : 'border-[#D4DDE7] focus:border-[#1264A0]'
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

          <div className="bg-[#F7F9FB] border border-[#E2E8EF] border-l-2 border-l-[#20B7D5] p-4 flex items-start gap-3 text-[13px] text-[#55565A]">
            <Info className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#1C2733]">Configurable Opportunity Tracks: </strong>
              Select a category below to view collaboration requirements and pre-fill your enquiry.
              Active engagement terms are confirmed directly by Grace SRK management and managed via
              Website Content settings.
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Category Selector + Live Track Details Panel */}
      <section className="bg-[#F7F9FB] border-b border-[#E2E8EF] py-14 sm:py-16">
        <ScrollReveal>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Selector List */}
              <div className="lg:col-span-5 space-y-2.5" role="tablist" aria-label="Collaboration categories">
                {activeTracks.map((track) => {
                  const isActive = track.id === selectedTrackId;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectTrack(track.id, track.title, false)}
                      className={`w-full text-left p-5 border rounded-[2px] flex items-center justify-between gap-4 transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-white border-[#1264A0] border-l-4 border-l-[#20B7D5] shadow-sm'
                          : 'bg-white/70 border-[#E2E8EF] hover:bg-white hover:border-[#1264A0]/50'
                      }`}
                    >
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                          Track {track.code}
                        </span>
                        <h2 className="font-heading text-xl font-semibold text-[#1C2733] mt-0.5">
                          {track.title}
                        </h2>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isActive ? 'text-[#1264A0] translate-x-0.5' : 'text-[#55565A]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Right Active Category Brief */}
              <div className="lg:col-span-7 bg-white border border-[#E2E8EF] p-7 sm:p-10 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8EF] pb-4">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                    Selected Category · Track {activeTrack.code}
                  </span>
                  <span className="px-3 py-1 bg-[#F7F9FB] border border-[#E2E8EF] text-[11px] font-medium text-[#55565A]">
                    {activeTrack.status}
                  </span>
                </div>

                <h3 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733]">
                  {activeTrack.title}
                </h3>

                <p className="text-[15px] leading-relaxed text-[#55565A]">{activeTrack.summary}</p>

                <div className="space-y-2.5 pt-2">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1C2733]">
                    Typical Engagement Fit
                  </p>
                  <ul className="space-y-2">
                    {activeTrack.suitableFor.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2.5 text-[14px] text-[#1C2733]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#1264A0] shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-[13px] text-[#55565A] bg-[#F7F9FB] p-4 border-l-2 border-[#20B7D5]">
                  {activeTrack.verifiedBenefitsNote}
                </p>

                <button
                  type="button"
                  onClick={() => handleSelectTrack(activeTrack.id, activeTrack.title, true)}
                  className="inline-flex items-center justify-center px-6 py-3 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white text-[13px] font-semibold rounded-[2px] transition-all cursor-pointer"
                >
                  Apply Under {activeTrack.title}
                </button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Join Enquiry / Application Form */}
      <section ref={formRef} className="bg-white py-14 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#E2E8EF] p-6 sm:p-10 space-y-6">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                Collaboration Form
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#1C2733] mt-1">
                Submit Your Profile or Proposal
              </h2>
            </div>

            {!applicationsOpen ? (
              <div className="bg-[#F7F9FB] border border-[#E2E8EF] p-6 text-[14px] text-[#55565A]">
                Online collaboration applications are currently paused. Please reach out directly via
                the Contact page for enquiries.
              </div>
            ) : submitMode === 'live-sent' ? (
              <div className="bg-[#F7F9FB] border border-[#1264A0]/30 p-6 space-y-3">
                <h3 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">
                  Submission Received
                </h3>
                <p className="text-[14px] text-[#55565A]">
                  Thank you, {form.name}. Your expression of interest under{' '}
                  <strong>{form.areaOfInterest}</strong> has been recorded.
                </p>
              </div>
            ) : submitMode === 'prepared-offline' ? (
              <PreparedSubmissionCard
                title="Join Enquiry Prepared"
                summaryText={buildJoinSummary()}
                whatsappLabel="Join Grace SRK"
                onEdit={() => setSubmitMode(null)}
              />
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {submitMode === 'error' && serverError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 bg-red-50 border border-red-200 p-3 text-[13px] text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="join-name"
                      className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                    >
                      Full Name <span className="text-[#1264A0]">*</span>
                    </label>
                    <input
                      id="join-name"
                      type="text"
                      value={form.name}
                      onChange={(e) => handleFieldChange('name', e.target.value)}
                      onBlur={() => handleFieldBlur('name')}
                      placeholder="Your full name"
                      className={getInputClass('name')}
                    />
                    {errors.name && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1">
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="join-mobile"
                      className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                    >
                      Mobile Number <span className="text-[#1264A0]">*</span>
                    </label>
                    <input
                      id="join-mobile"
                      type="tel"
                      value={form.mobile}
                      onChange={(e) => handleFieldChange('mobile', e.target.value)}
                      onBlur={() => handleFieldBlur('mobile')}
                      placeholder="+91 9XXXXXXXXX"
                      className={getInputClass('mobile')}
                    />
                    {errors.mobile && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1">
                        {errors.mobile}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="join-email"
                      className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                    >
                      Email Address <span className="text-[#1264A0]">*</span>
                    </label>
                    <input
                      id="join-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => handleFieldChange('email', e.target.value)}
                      onBlur={() => handleFieldBlur('email')}
                      placeholder="name@example.com"
                      className={getInputClass('email')}
                    />
                    {errors.email && (
                      <p role="alert" className="text-[12px] text-red-700 mt-1">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="join-track"
                      className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                    >
                      Area of Interest
                    </label>
                    <select
                      id="join-track"
                      value={form.areaOfInterest}
                      onChange={(e) => handleFieldChange('areaOfInterest', e.target.value)}
                      className={getInputClass()}
                    >
                      {activeTracks.map((t) => (
                        <option key={t.id} value={t.title}>
                          {t.title}
                        </option>
                      ))}
                      <option value="General Business Collaboration">
                        General Business Collaboration
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="join-exp"
                    className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                  >
                    Experience / Background (Optional)
                  </label>
                  <input
                    id="join-exp"
                    type="text"
                    value={form.experience}
                    onChange={(e) => handleFieldChange('experience', e.target.value)}
                    placeholder="e.g. Real estate advisory in Vizag, Landowner in Bheemunipatnam, Civil Engineering..."
                    className={getInputClass()}
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-msg"
                    className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
                  >
                    Message <span className="text-[#1264A0]">*</span>
                  </label>
                  <textarea
                    id="join-msg"
                    rows={4}
                    value={form.message}
                    onChange={(e) => handleFieldChange('message', e.target.value)}
                    onBlur={() => handleFieldBlur('message')}
                    placeholder="Share how you would like to collaborate or connect with Grace SRK..."
                    className={getInputClass('message')}
                  />
                  {errors.message && (
                    <p role="alert" className="text-[12px] text-red-700 mt-1">
                      {errors.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] text-white text-[14px] font-semibold rounded-[2px] transition-all cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Validating...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Application / Enquiry
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
