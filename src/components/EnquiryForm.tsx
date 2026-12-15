import React, { useState, useEffect } from 'react';
import {
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { useWhatsApp } from './WhatsAppWidget';
import { PreparedSubmissionCard } from './PreparedSubmissionCard';
import {
  validateContactBasics,
  dispatchEnquiryPayload,
  SubmissionResult,
} from '../utils/enquirySubmission';
import { useInView } from '../utils/useInView';

export type EnquiryType =
  | 'Plot Enquiry'
  | 'Project Information'
  | 'Price Details'
  | 'Site Visit'
  | 'General Enquiry';

interface EnquiryFormProps {
  defaultProjectSlug?: string;
  defaultEnquiryType?: EnquiryType;
  defaultPlotNumber?: string;
  compact?: boolean;
  heading?: string;
}

interface FormState {
  fullName: string;
  phone: string;
  email: string;
  interestedProject: string;
  interestedPlot: string;
  preferredPlotSize: string;
  enquiryType: EnquiryType;
  preferredVisitDate: string;
  preferredTime: string;
  message: string;
}

type ValidatedKey = 'fullName' | 'phone' | 'email' | 'message';
type FieldErrors = Partial<Record<ValidatedKey, string>>;

export function EnquiryForm({
  defaultProjectSlug = '',
  defaultEnquiryType = 'Plot Enquiry',
  defaultPlotNumber = '',
  compact = false,
  heading,
}: EnquiryFormProps) {
  const { properties, settings } = useSiteData();
  const { openWhatsApp } = useWhatsApp();
  const { ref: formRef, inView: formInView } = useInView<HTMLFormElement>();

  const [form, setForm] = useState<FormState>({
    fullName: '',
    phone: '',
    email: '',
    interestedProject: defaultProjectSlug || 'general',
    interestedPlot: defaultPlotNumber || '',
    preferredPlotSize: '',
    enquiryType: defaultEnquiryType,
    preferredVisitDate: '',
    preferredTime: 'Morning (10:00 AM – 12:30 PM)',
    message: '',
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      interestedProject: defaultProjectSlug || prev.interestedProject,
      interestedPlot: defaultPlotNumber || prev.interestedPlot,
      enquiryType: defaultEnquiryType,
    }));
    setSubmitMode(null);
  }, [defaultProjectSlug, defaultEnquiryType, defaultPlotNumber]);

  const [touched, setTouched] = useState<Partial<Record<ValidatedKey, boolean>>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitMode, setSubmitMode] = useState<null | SubmissionResult | 'error'>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const selectedProjectObj = properties.find((p) => p.slug === form.interestedProject);

  const computeErrors = (nextForm: FormState): FieldErrors => {
    const basic = validateContactBasics({
      name: nextForm.fullName,
      phone: nextForm.phone,
      email: nextForm.email,
      message: nextForm.message,
    });
    const next: FieldErrors = {};
    if (basic.name) next.fullName = basic.name;
    if (basic.phone) next.phone = basic.phone;
    if (basic.email) next.email = basic.email;
    if (basic.message) next.message = basic.message;
    return next;
  };

  const handleFieldChange = (field: keyof FormState, value: string) => {
    const nextForm = { ...form, [field]: value };
    setForm(nextForm);
    if (field === 'fullName' || field === 'phone' || field === 'email' || field === 'message') {
      if (touched[field]) {
        const nextErrs = computeErrors(nextForm);
        setErrors((prev) => ({ ...prev, [field]: nextErrs[field] }));
      }
    }
  };

  const handleFieldBlur = (field: ValidatedKey) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextErrs = computeErrors(form);
    setErrors((prev) => ({ ...prev, [field]: nextErrs[field] }));
  };

  const buildSummaryText = () => {
    const projectName = selectedProjectObj
      ? selectedProjectObj.title
      : 'General / Any Upcoming Plotted Project';
    return [
      `Grace SRK Enquiry — ${form.enquiryType}`,
      `Name: ${form.fullName.trim()}`,
      `Phone: ${form.phone.trim()}`,
      `Email: ${form.email.trim()}`,
      `Project: ${projectName}`,
      `Preferred Plot Size: ${form.preferredPlotSize || 'Not specified'}`,
      form.enquiryType === 'Site Visit' && form.preferredVisitDate
        ? `Preferred Visit Date: ${form.preferredVisitDate}`
        : null,
      `Message: ${form.message.trim()}`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ fullName: true, phone: true, email: true, message: true });
    const nextErrors = computeErrors(form);
    setErrors(nextErrors);
    setServerError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const outcome = await dispatchEnquiryPayload({
        customerName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        interestedProject: form.interestedProject,
        propertySlug: form.interestedProject,
        interestedPropertyTitle: selectedProjectObj?.title || 'General / All Visakhapatnam Projects',
        propertyTitle: selectedProjectObj?.title || 'General Visakhapatnam Site Visit',
        interestedPlot: form.interestedPlot.trim(),
        preferredPlotSize: form.preferredPlotSize,
        enquiryType: form.enquiryType,
        preferredVisitDate: form.preferredVisitDate,
        preferredTime: form.preferredTime,
        message: form.message.trim(),
      });
      setSubmitMode(outcome);
    } catch (err) {
      setSubmitMode('error');
      setServerError(
        err instanceof Error
          ? err.message
          : 'Unable to submit enquiry right now. Please try WhatsApp or retry shortly.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getInputClass = (field?: ValidatedKey) =>
    `w-full px-3.5 py-2.5 bg-white border text-[#1C2733] text-[14px] rounded-xl placeholder:text-[#55565A]/55 focus:outline-none transition-colors ${
      field && errors[field]
        ? 'border-red-500 focus:border-red-600'
        : 'border-[#D4DDE7] focus:border-[#1264A0]'
    }`;

  if (submitMode === 'live-sent') {
    return (
      <div className="rounded-2xl bg-[#F7F9FB] border border-[#1264A0]/30 p-6 sm:p-8 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#1264A0] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">Enquiry Received</h3>
            <p className="text-[14px] text-[#55565A] mt-1 leading-relaxed">
              Thank you, {form.fullName}. Your {form.enquiryType.toLowerCase()} details have been
              recorded for {selectedProjectObj ? selectedProjectObj.title : 'Grace SRK'}.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSubmitMode(null);
            setTouched({});
            setForm((prev) => ({ ...prev, message: '' }));
          }}
          className="text-[13px] font-semibold text-[#1264A0] hover:underline cursor-pointer"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  if (submitMode === 'prepared-offline') {
    return (
      <PreparedSubmissionCard
        title="Enquiry Summary Validated & Prepared"
        summaryText={buildSummaryText()}
        whatsappLabel={form.enquiryType}
        onEdit={() => setSubmitMode(null)}
      />
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {heading && (
        <div className="pb-2 border-b border-[#E2E8EF]">
          <h3 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733]">{heading}</h3>
        </div>
      )}

      {submitMode === 'error' && serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-[13px] text-red-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      )}

      <div
        style={{ transitionDuration: '450ms', transitionDelay: '0ms' }}
        className={`reveal-base ${formInView ? 'is-visible' : ''} grid grid-cols-1 ${compact ? 'gap-4' : 'sm:grid-cols-2 gap-4'}`}
      >
        <div>
          <label htmlFor="enq-name" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
            Full Name <span className="text-[#1264A0]">*</span>
          </label>
          <input
            id="enq-name"
            type="text"
            value={form.fullName}
            onChange={(e) => handleFieldChange('fullName', e.target.value)}
            onBlur={() => handleFieldBlur('fullName')}
            aria-invalid={Boolean(errors.fullName)}
            placeholder="Your full name"
            className={getInputClass('fullName')}
          />
          {errors.fullName && (
            <p role="alert" className="text-[12px] text-red-700 mt-1">
              {errors.fullName}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="enq-phone" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
            Mobile Number <span className="text-[#1264A0]">*</span>
          </label>
          <input
            id="enq-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => handleFieldChange('phone', e.target.value)}
            onBlur={() => handleFieldBlur('phone')}
            aria-invalid={Boolean(errors.phone)}
            placeholder="+91 9XXXXXXXXX"
            className={getInputClass('phone')}
          />
          {errors.phone && (
            <p role="alert" className="text-[12px] text-red-700 mt-1">
              {errors.phone}
            </p>
          )}
        </div>
      </div>

      <div
        style={{ transitionDuration: '450ms', transitionDelay: '60ms' }}
        className={`reveal-base ${formInView ? 'is-visible' : ''} grid grid-cols-1 ${compact ? 'gap-4' : 'sm:grid-cols-2 gap-4'}`}
      >
        <div>
          <label htmlFor="enq-email" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
            Email Address <span className="text-[#1264A0]">*</span>
          </label>
          <input
            id="enq-email"
            type="email"
            value={form.email}
            onChange={(e) => handleFieldChange('email', e.target.value)}
            onBlur={() => handleFieldBlur('email')}
            aria-invalid={Boolean(errors.email)}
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
          <label htmlFor="enq-type" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
            Enquiry Type
          </label>
          <select
            id="enq-type"
            value={form.enquiryType}
            onChange={(e) => handleFieldChange('enquiryType', e.target.value)}
            className={getInputClass()}
          >
            <option value="Plot Enquiry">Plot Enquiry</option>
            <option value="Site Visit">Site Visit</option>
            <option value="Project Information">Project Information</option>
            <option value="Price Details">Price Details</option>
            <option value="General Enquiry">General Enquiry</option>
          </select>
        </div>
      </div>

      <div
        style={{ transitionDuration: '450ms', transitionDelay: '120ms' }}
        className={`reveal-base ${formInView ? 'is-visible' : ''} grid grid-cols-1 ${compact ? 'gap-4' : 'sm:grid-cols-2 gap-4'}`}
      >
        <div>
          <label
            htmlFor="enq-project"
            className="block text-[13px] font-medium text-[#1C2733] mb-1.5"
          >
            Interested Project
          </label>
          <select
            id="enq-project"
            value={form.interestedProject}
            onChange={(e) => handleFieldChange('interestedProject', e.target.value)}
            className={getInputClass()}
          >
            <option value="general">General / All Visakhapatnam Projects</option>
            {properties.map((p) => (
              <option key={p.id} value={p.slug}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="enq-size" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
            Preferred Plot Size
          </label>
          <select
            id="enq-size"
            value={form.preferredPlotSize}
            onChange={(e) => handleFieldChange('preferredPlotSize', e.target.value)}
            className={getInputClass()}
          >
            <option value="">Select preferred range (optional)</option>
            <option value="Under 200 Sq. Yds.">Under 200 Sq. Yds.</option>
            <option value="200 – 300 Sq. Yds.">200 – 300 Sq. Yds.</option>
            <option value="300+ Sq. Yds.">300+ Sq. Yds.</option>
            <option value="Open to Project Options">Open to Project Options</option>
          </select>
        </div>
      </div>

      {form.enquiryType === 'Site Visit' && (
        <div className={`grid grid-cols-1 ${compact ? 'gap-4' : 'sm:grid-cols-2 gap-4'}`}>
          <div>
            <label htmlFor="enq-date" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
              Preferred Site Visit Date
            </label>
            <input
              id="enq-date"
              type="date"
              value={form.preferredVisitDate}
              onChange={(e) => handleFieldChange('preferredVisitDate', e.target.value)}
              className={getInputClass()}
            />
          </div>
          <div>
            <label htmlFor="enq-time" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
              Preferred Time Slot
            </label>
            <select
              id="enq-time"
              value={form.preferredTime}
              onChange={(e) => handleFieldChange('preferredTime', e.target.value)}
              className={getInputClass()}
            >
              <option value="Morning (10:00 AM – 12:30 PM)">Morning (10:00 AM – 12:30 PM)</option>
              <option value="Afternoon (12:30 PM – 3:30 PM)">Afternoon (12:30 PM – 3:30 PM)</option>
              <option value="Evening (3:30 PM – 6:00 PM)">Evening (3:30 PM – 6:00 PM)</option>
            </select>
          </div>
        </div>
      )}

      {form.interestedPlot && (
        <div className="rounded-xl bg-[#F7F9FB] border border-[#E2E8EF] px-3.5 py-2 text-[12px] text-[#1C2733] flex items-center justify-between">
          <span>
            Selected Plot Reference: <strong>{form.interestedPlot}</strong>
          </span>
          <button
            type="button"
            onClick={() => handleFieldChange('interestedPlot', '')}
            className="text-[#1264A0] hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      <div
        style={{ transitionDuration: '450ms', transitionDelay: '180ms' }}
        className={`reveal-base ${formInView ? 'is-visible' : ''}`}
      >
        <label htmlFor="enq-message" className="block text-[13px] font-medium text-[#1C2733] mb-1.5">
          Message <span className="text-[#1264A0]">*</span>
        </label>
        <textarea
          id="enq-message"
          rows={compact ? 3 : 4}
          value={form.message}
          onChange={(e) => handleFieldChange('message', e.target.value)}
          onBlur={() => handleFieldBlur('message')}
          aria-invalid={Boolean(errors.message)}
          placeholder="Share your plot preferences, questions on layout approvals, or preferred time to connect..."
          className={getInputClass('message')}
        />
        {errors.message && (
          <p role="alert" className="text-[12px] text-red-700 mt-1">
            {errors.message}
          </p>
        )}
      </div>

      <div
        style={{ transitionDuration: '450ms', transitionDelay: '220ms' }}
        className={`reveal-base ${formInView ? 'is-visible' : ''} pt-2 flex flex-wrap items-center gap-3`}
      >
        <button
          type="submit"
          disabled={submitting}
          className="group inline-flex items-center gap-2 px-6 py-3 bg-[#1264A0] hover:bg-[#164B78] active:scale-[0.98] disabled:opacity-60 text-white text-[14px] font-semibold rounded-full transition-all cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Send className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              Submit Enquiry
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            openWhatsApp(
              selectedProjectObj
                ? selectedProjectObj.whatsappInquiryText
                : settings?.contact?.whatsappDefaultMessage,
              selectedProjectObj ? selectedProjectObj.title : 'Visakhapatnam Plot Enquiry'
            )
          }
          className="inline-flex items-center gap-2 px-5 py-3 border border-[#1264A0] text-[#1264A0] hover:bg-[#F7F9FB] active:scale-[0.98] text-[14px] font-semibold rounded-full transition-all cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp
        </button>
      </div>
    </form>
  );
}
