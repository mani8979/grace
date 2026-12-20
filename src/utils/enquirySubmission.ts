import { resolveApiUrl } from './apiBase';

export function validateContactBasics(fields: {
  name: string;
  phone: string;
  email: string;
  message: string;
}) {
  const errors: { name?: string; phone?: string; email?: string; message?: string } = {};

  if (!fields.name.trim() || fields.name.trim().length < 2) {
    errors.name = 'Please enter your full name.';
  }
  const cleanPhone = fields.phone.replace(/[\s\-()]/g, '');
  if (!cleanPhone || !/^\+?\d{10,15}$/.test(cleanPhone)) {
    errors.phone = 'Please enter a valid 10-digit mobile number (with optional country code).';
  }
  if (!fields.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!fields.message.trim() || fields.message.trim().length < 8) {
    errors.message = 'Please add a brief note regarding your enquiry.';
  }

  return errors;
}

export type SubmissionResult = 'live-sent' | 'prepared-offline';

export async function dispatchEnquiryPayload(
  payload: Record<string, unknown>
): Promise<SubmissionResult> {
  const isSiteVisit =
    payload.enquiryType === 'Site Visit' && payload.formType !== 'join-network';
  const endpoint = isSiteVisit ? '/api/site-visits' : '/api/enquiries';

  const res = await fetch(resolveApiUrl(endpoint), {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Submission returned status ${res.status}`);
  }

  return 'live-sent';
}
