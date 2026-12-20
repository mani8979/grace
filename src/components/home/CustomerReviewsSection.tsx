import React, { useState } from 'react';
import { CheckCircle2, Loader2, MapPin, MessageSquarePlus, Quote, Star, X } from 'lucide-react';
import { useSiteData } from '../../context/SiteDataContext';
import { resolveApiUrl } from '../../utils/apiBase';

export function CustomerReviewsSection() {
  const { testimonials, properties } = useSiteData();
  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [location, setLocation] = useState('Visakhapatnam');
  const [projectTitle, setProjectTitle] = useState('');
  const [quote, setQuote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const openReviewModal = () => {
    setError(null);
    setSubmittedMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (customerName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (quote.trim().length < 10) {
      setError('Please share at least 10 characters in your review.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(resolveApiUrl('/api/reviews'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          location: location.trim() || 'Visakhapatnam',
          projectTitle: projectTitle.trim(),
          quote: quote.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'Unable to submit review right now.');
      }
      setSubmittedMsg(
        json.message ||
          'Thank you! Your review has been received by Grace SRK and will appear once verified.'
      );
      setCustomerName('');
      setQuote('');
      setProjectTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="customer-reviews"
      aria-label="Customer Reviews"
      className="relative border-t border-[#E2E8EF] bg-[#F7F9FB] pt-14 pb-36 sm:pt-16 sm:pb-40 lg:pb-36"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 space-y-8">
        {/* Header Row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-3">
              <span className="h-[2px] w-6 bg-[#20B7D5]" aria-hidden="true" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0] sm:text-[12px]">
                Customer Voices · Grace SRK
              </p>
            </div>
            <h2 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#1C2733] sm:text-3xl lg:text-[34px]">
              Customer Reviews
            </h2>
            <p className="text-[13.5px] leading-relaxed text-[#55565A] sm:text-[14.5px]">
              Verified feedback from plot owners, families, and landowners across our Visakhapatnam developments.
            </p>
          </div>

          <button
            type="button"
            onClick={openReviewModal}
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start sm:self-auto rounded-full bg-[#12345A] hover:bg-[#164B78] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xs transition-colors cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4 text-[#7DD3FC]" />
            <span>Write a Review</span>
          </button>
        </div>

        {/* Review Cards Grid / Carousel */}
        {testimonials.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {testimonials.map((item) => {
              const initials = item.customerName
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0]?.toUpperCase() || '')
                .join('');

              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between gap-5 rounded-2xl border border-[#DCE6F2] bg-white p-6 shadow-xs transition-all hover:border-[#1264A0]/45 hover:shadow-md"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF4FD] text-[#1264A0]">
                        <Quote className="w-4 h-4" />
                      </span>
                      <div className="flex items-center gap-0.5 text-[#F59E0B]" aria-hidden="true">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </div>
                    </div>

                    <p className="text-[14.5px] leading-[1.7] text-[#2D3748]">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center gap-3 border-t border-[#F0F4F8] pt-4">
                    {item.imageUrl ? (
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#DCE6F2] bg-[#F4F7FB] flex items-center justify-center">
                        <img
                          src={item.imageUrl}
                          alt={item.customerName}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#12345A] to-[#1677C8] text-[13px] font-bold text-white">
                        {initials || 'GS'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-heading text-[14.5px] font-bold text-[#1C2733] truncate">
                        {item.customerName}
                      </p>
                      <p className="inline-flex items-center gap-1 text-[12px] text-[#55565A] truncate max-w-full">
                        <MapPin className="w-3 h-3 shrink-0 text-[#1264A0]" />
                        <span className="truncate">
                          {[item.projectTitle, item.location].filter(Boolean).join(' · ')}
                        </span>
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DCE6F2] bg-white p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xs">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF4FD] text-[#1264A0]">
                <Quote className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h3 className="font-heading text-[18px] font-bold text-[#1C2733]">
                  Share Your Grace SRK Experience
                </h3>
                <p className="text-[13.5px] leading-relaxed text-[#55565A] max-w-xl">
                  Bought a plot or visited one of our layouts across Visakhapatnam? Submit your review here—verified feedback is published directly by Grace SRK.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openReviewModal}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[#1264A0]/30 bg-[#F7F9FB] hover:border-[#1264A0] hover:bg-[#EAF4FD] px-5 py-2.5 text-[13px] font-semibold text-[#12345A] transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-[#1264A0]" />
              <span>Be the First to Review</span>
            </button>
          </div>
        )}
      </div>

      {/* Customer Review Submission Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#061326]/65 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Submit a Customer Review"
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#DCE6F2] bg-white p-6 sm:p-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8EF] pb-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
                  Customer Feedback
                </p>
                <h3 className="font-heading text-xl font-bold text-[#1C2733] mt-0.5">
                  Write a Customer Review
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close review modal"
                className="rounded-lg border border-[#E2E8EF] p-1.5 text-[#55565A] hover:text-[#1C2733] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedMsg ? (
              <div className="space-y-4 py-2 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A34A]" />
                <p className="font-heading text-[17px] font-bold text-[#1C2733]">
                  Review Submitted
                </p>
                <p className="text-[13.5px] leading-relaxed text-[#55565A]">{submittedMsg}</p>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="inline-flex items-center justify-center rounded-full bg-[#12345A] px-6 py-2.5 text-[13px] font-semibold text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-[#1C2733]">
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-[#D4DDE7] bg-white px-3.5 py-2.5 text-[13.5px] text-[#1C2733] focus:border-[#1264A0] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                      City / Location
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Visakhapatnam"
                      className="w-full rounded-xl border border-[#D4DDE7] bg-white px-3.5 py-2.5 text-[13.5px] text-[#1C2733] focus:border-[#1264A0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                      Project / Layout (Optional)
                    </label>
                    <select
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#D4DDE7] bg-white px-3.5 py-2.5 text-[13.5px] text-[#1C2733] focus:border-[#1264A0] focus:outline-none"
                    >
                      <option value="">General Experience</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.title}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#1C2733] mb-1">
                    Your Review *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="Share your feedback about plot selection, documentation, or site visit experience..."
                    className="w-full rounded-xl border border-[#D4DDE7] bg-white px-3.5 py-2.5 text-[13.5px] text-[#1C2733] focus:border-[#1264A0] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-[#DCE6F2] px-4 py-2 text-[13px] font-semibold text-[#55565A] hover:text-[#1C2733] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#12345A] hover:bg-[#164B78] px-5 py-2 text-[13px] font-semibold text-white cursor-pointer disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{submitting ? 'Submitting...' : 'Submit Review'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
