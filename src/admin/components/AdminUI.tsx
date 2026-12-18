import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** Shared Grace SRK Enterprise Admin Design System tokens & classes. */
export const ADMIN_THEME = {
  primaryNavy: '#12345A',
  deepNavy: '#0B2545',
  royalBlue: '#1677C8',
  accentBlue: '#32A5E8',
  background: '#F4F7FB',
  card: '#FFFFFF',
  border: '#E4EAF1',
  textPrimary: '#172B42',
  textSecondary: '#708198',
  success: '#16A36A',
  warning: '#E6A23C',
  danger: '#DC4C4C',
} as const;

export const adminCardCls =
  'bg-white border border-[#E4EAF1] rounded-2xl shadow-[0_10px_28px_-16px_rgba(11,37,69,0.12)]';

export const adminSubCardCls =
  'bg-[#F4F7FB] border border-[#E4EAF1] rounded-xl p-4';

export const adminLabelCls =
  'block text-[12px] font-semibold text-[#172B42] mb-1.5';

export const adminInputCls =
  'w-full px-3.5 py-2.5 bg-white border border-[#E4EAF1] text-[13px] text-[#172B42] placeholder:text-[#708198]/75 rounded-xl shadow-[0_1px_2px_rgba(11,37,69,0.03)] transition-all focus:outline-none focus:border-[#1677C8] focus:ring-3 focus:ring-[#32A5E8]/15';

export const adminSelectCls =
  'w-full px-3.5 py-2.5 bg-white border border-[#E4EAF1] text-[13px] text-[#172B42] rounded-xl shadow-[0_1px_2px_rgba(11,37,69,0.03)] transition-all focus:outline-none focus:border-[#1677C8] focus:ring-3 focus:ring-[#32A5E8]/15';

export const adminTextareaCls =
  'w-full px-3.5 py-2.5 bg-white border border-[#E4EAF1] text-[13px] text-[#172B42] placeholder:text-[#708198]/75 rounded-xl shadow-[0_1px_2px_rgba(11,37,69,0.03)] transition-all focus:outline-none focus:border-[#1677C8] focus:ring-3 focus:ring-[#32A5E8]/15';

export const adminBtnPrimaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#12345A] to-[#1677C8] hover:from-[#0B2545] hover:to-[#125EA4] disabled:opacity-55 text-white text-[13px] font-semibold rounded-xl shadow-[0_8px_18px_-8px_rgba(22,119,200,0.55)] transition-all cursor-pointer';

export const adminBtnSecondaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#E4EAF1] hover:border-[#1677C8]/50 hover:bg-[#F4F7FB] disabled:opacity-55 text-[#12345A] text-[13px] font-semibold rounded-xl shadow-[0_1px_3px_rgba(11,37,69,0.04)] transition-all cursor-pointer';

export const adminBtnDangerCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#DC4C4C] hover:bg-[#C23B3B] disabled:opacity-55 text-white text-[13px] font-semibold rounded-xl shadow-[0_6px_16px_-6px_rgba(220,76,76,0.5)] transition-all cursor-pointer';

export const adminIconBtnCls =
  'inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4EAF1] bg-white hover:border-[#1677C8]/45 hover:bg-[#F4F7FB] text-[#172B42] transition-colors cursor-pointer disabled:opacity-40';

/** Organic layered SVG wave accent for headers, hero banners, and card corners. */
export function AdminCurvedWave({
  variant = 'hero',
  className = '',
}: {
  variant?: 'hero' | 'subtle' | 'sidebar';
  className?: string;
}) {
  if (variant === 'sidebar') {
    return (
      <svg
        viewBox="0 0 280 120"
        fill="none"
        aria-hidden="true"
        preserveAspectRatio="none"
        className={`pointer-events-none select-none ${className}`}
      >
        <path
          d="M0 44C58 18 118 74 188 52C232 38 258 18 280 10V120H0V44Z"
          fill="rgba(50,165,232,0.12)"
        />
        <path
          d="M0 78C72 52 138 102 214 78C244 68 266 56 280 48V120H0V78Z"
          fill="rgba(255,255,255,0.06)"
        />
      </svg>
    );
  }

  if (variant === 'subtle') {
    return (
      <svg
        viewBox="0 0 420 120"
        fill="none"
        aria-hidden="true"
        preserveAspectRatio="none"
        className={`pointer-events-none select-none ${className}`}
      >
        <path
          d="M140 0C220 34 268 82 420 64V0H140Z"
          fill="url(#graceSubtleWave)"
          opacity="0.18"
        />
        <defs>
          <linearGradient id="graceSubtleWave" x1="140" y1="0" x2="420" y2="80" gradientUnits="userSpaceOnUse">
            <stop stopColor="#32A5E8" />
            <stop offset="1" stopColor="#1677C8" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 1200 220"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M0 164C190 92 410 218 670 156C885 104 1045 48 1200 84V220H0V164Z"
        fill="rgba(50,165,232,0.16)"
      />
      <path
        d="M0 190C240 132 490 232 760 176C940 138 1085 105 1200 126V220H0V190Z"
        fill="rgba(255,255,255,0.08)"
      />
      <circle cx="1080" cy="48" r="110" fill="rgba(50,165,232,0.12)" />
    </svg>
  );
}

/** Curved gradient page hero banner consistent across Admin modules. */
export function AdminPageBanner({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B2545] via-[#12345A] to-[#1677C8] px-5 py-5 sm:px-7 sm:py-6 text-white shadow-[0_16px_38px_-18px_rgba(11,37,69,0.5)]">
      <AdminCurvedWave variant="hero" className="absolute inset-0 w-full h-full" />
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8CD6FF]">
            {eyebrow}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
            {title}
          </h2>
          {description && (
            <p className="text-[13px] text-white/80 max-w-2xl leading-relaxed">
              {description}
            </p>
          )}
          {meta && <div className="pt-1 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}

export type AdminBadgeVariant =
  | 'navy'
  | 'blue'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

const BADGE_CLASSES: Record<AdminBadgeVariant, string> = {
  navy: 'bg-[#12345A]/10 text-[#12345A] border-[#12345A]/20',
  blue: 'bg-[#1677C8]/10 text-[#1677C8] border-[#1677C8]/25',
  accent: 'bg-[#32A5E8]/15 text-[#0E6BA8] border-[#32A5E8]/30',
  success: 'bg-[#16A36A]/10 text-[#118454] border-[#16A36A]/25',
  warning: 'bg-[#E6A23C]/12 text-[#A76A0C] border-[#E6A23C]/30',
  danger: 'bg-[#DC4C4C]/10 text-[#B83232] border-[#DC4C4C]/25',
  neutral: 'bg-[#F4F7FB] text-[#708198] border-[#E4EAF1]',
};

export function AdminBadge({
  variant = 'neutral',
  children,
  className = '',
}: {
  variant?: AdminBadgeVariant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Semantic helper mapping common workflow status strings to AdminBadge variants. */
export function getStatusBadgeVariant(status: string): AdminBadgeVariant {
  switch (status) {
    case 'Available':
    case 'Completed':
    case 'Confirmed':
    case 'Converted':
    case 'Published':
    case 'Verified':
      return 'success';
    case 'Ongoing':
    case 'Contacted':
    case 'Rescheduled':
    case 'Booked':
      return 'blue';
    case 'Upcoming':
    case 'New':
    case 'Follow-up':
      return 'accent';
    case 'Pending':
    case 'Reserved':
    case 'Limited Availability':
    case 'Details Coming Soon':
      return 'warning';
    case 'Sold Out':
    case 'Sold':
    case 'Cancelled':
    case 'Blocked':
    case 'Unavailable':
      return 'danger';
    case 'Registered':
      return 'navy';
    default:
      return 'neutral';
  }
}

export function AdminStatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'blue',
  to,
  onClick,
  active = false,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: LucideIcon;
  tone?: 'navy' | 'blue' | 'accent' | 'success' | 'warning' | 'danger';
  to?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  const toneStyles: Record<string, { iconBox: string; glow: string }> = {
    navy: {
      iconBox: 'bg-[#12345A]/10 text-[#12345A]',
      glow: 'bg-[#12345A]/6',
    },
    blue: {
      iconBox: 'bg-[#1677C8]/12 text-[#1677C8]',
      glow: 'bg-[#1677C8]/7',
    },
    accent: {
      iconBox: 'bg-[#32A5E8]/15 text-[#0F6DA6]',
      glow: 'bg-[#32A5E8]/9',
    },
    success: {
      iconBox: 'bg-[#16A36A]/12 text-[#16A36A]',
      glow: 'bg-[#16A36A]/7',
    },
    warning: {
      iconBox: 'bg-[#E6A23C]/14 text-[#B97810]',
      glow: 'bg-[#E6A23C]/8',
    },
    danger: {
      iconBox: 'bg-[#DC4C4C]/12 text-[#DC4C4C]',
      glow: 'bg-[#DC4C4C]/7',
    },
  };
  const style = toneStyles[tone] || toneStyles.blue;

  const inner = (
    <div
      className={`group relative overflow-hidden rounded-2xl bg-white border p-5 transition-all h-full flex flex-col justify-between gap-3 ${
        active
          ? 'border-[#1677C8] ring-3 ring-[#32A5E8]/15 shadow-[0_14px_30px_-16px_rgba(22,119,200,0.35)]'
          : 'border-[#E4EAF1] shadow-[0_10px_28px_-16px_rgba(11,37,69,0.1)] hover:border-[#32A5E8]/60 hover:-translate-y-0.5'
      }`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-7 -top-7 h-24 w-24 rounded-full ${style.glow} transition-transform group-hover:scale-110`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#708198]">
            {label}
          </p>
          <p className="admin-kpi-value text-[#172B42] mt-2">{value}</p>
        </div>
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconBox}`}
        >
          <Icon className="w-5 h-5" />
        </span>
      </div>
      {sub && (
        <p className="admin-num relative text-[12px] text-[#708198] border-t border-[#F4F7FB] pt-2.5 truncate">
          {sub}
        </p>
      )}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full">
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="block w-full text-left h-full cursor-pointer">
        {inner}
      </button>
    );
  }
  return inner;
}

export function AdminFeedbackBanner({
  feedback,
  onDismiss,
  action,
}: {
  feedback: { type: 'ok' | 'err'; text: string } | null;
  onDismiss?: () => void;
  action?: React.ReactNode;
}) {
  if (!feedback) return null;
  const isOk = feedback.type === 'ok';
  return (
    <div
      role="alert"
      className={`rounded-xl border px-4 py-3 text-[13px] flex flex-wrap items-center justify-between gap-3 shadow-sm ${
        isOk
          ? 'bg-[#16A36A]/8 border-[#16A36A]/30 text-[#172B42]'
          : 'bg-[#DC4C4C]/8 border-[#DC4C4C]/30 text-[#992222]'
      }`}
    >
      <span className="flex items-center gap-2.5 font-medium">
        {isOk ? (
          <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 text-[#DC4C4C] shrink-0" />
        )}
        <span>{feedback.text}</span>
      </span>
      <div className="flex items-center gap-3 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-[12px] font-semibold underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

export function AdminSectionCard({
  title,
  subtitle,
  icon: Icon,
  headerRight,
  children,
  className = '',
  bodyClassName = 'p-5 sm:p-6',
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`${adminCardCls} overflow-hidden ${className}`}>
      <div className="px-5 py-4 sm:px-6 border-b border-[#E4EAF1] bg-gradient-to-r from-white to-[#F4F7FB]/55 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1677C8]/10 text-[#1677C8]">
              <Icon className="w-4 h-4" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="admin-section-heading text-[16px] sm:text-[17px] text-[#172B42] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[12px] text-[#708198] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
        </div>
        {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function AdminLoadingState({ label = 'Loading records...' }: { label?: string }) {
  return (
    <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#708198]">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1677C8]/10">
        <Loader2 className="w-5 h-5 animate-spin text-[#1677C8]" />
      </div>
      <span className="text-[13px] font-medium">{label}</span>
    </div>
  );
}

export function AdminEmptyState({
  icon: Icon = AlertCircle,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden py-14 px-6 text-center space-y-3">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F7FB] border border-[#E4EAF1] text-[#1677C8]">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-[16px] font-semibold text-[#172B42]">{title}</h3>
      {description && (
        <p className="text-[13px] text-[#708198] max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}

export function AdminErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[#DC4C4C]/30 bg-[#DC4C4C]/5 p-6 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#992222]">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DC4C4C]/10">
          <AlertCircle className="w-5 h-5 text-[#DC4C4C]" />
        </span>
        <span className="font-medium">{message}</span>
      </div>
      <button type="button" onClick={onRetry} className={adminBtnSecondaryCls}>
        Retry Request
      </button>
    </div>
  );
}

export function AdminSearchBar({
  value,
  onChange,
  onSearch,
  placeholder,
  buttonLabel = 'Search',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch?: () => void;
  placeholder: string;
  buttonLabel?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative flex-1 min-w-0">
        <Search className="w-4 h-4 text-[#708198] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSearch) {
              e.preventDefault();
              onSearch();
            }
          }}
          placeholder={placeholder}
          className={`${adminInputCls} pl-10`}
        />
      </div>
      {onSearch && (
        <button
          type="button"
          onClick={onSearch}
          className="px-4 py-2.5 bg-[#12345A] hover:bg-[#0B2545] text-white text-[12.5px] font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
        >
          {buttonLabel}
        </button>
      )}
    </div>
  );
}

export function AdminPagination({
  page,
  totalPages,
  onPageChange,
  summaryText,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  summaryText?: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-[#E4EAF1] px-4 py-3 text-[13px] shadow-[0_6px_20px_-14px_rgba(11,37,69,0.12)]">
      <span className="admin-num text-[#708198] font-medium">
        {summaryText ? `${summaryText} · ` : ''}Page{' '}
        <strong className="text-[#172B42]">{page}</strong> of{' '}
        <strong className="text-[#172B42]">{totalPages}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E4EAF1] bg-white text-[#172B42] font-semibold text-[12px] hover:border-[#1677C8] disabled:opacity-45 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E4EAF1] bg-white text-[#172B42] font-semibold text-[12px] hover:border-[#1677C8] disabled:opacity-45 cursor-pointer"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function AdminModal({
  open,
  onClose,
  eyebrow,
  title,
  maxWidthClass = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B2545]/60 backdrop-blur-[3px] p-4"
    >
      <div
        className={`relative bg-white border border-[#E4EAF1] rounded-2xl w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden shadow-[0_24px_60px_-20px_rgba(11,37,69,0.5)]`}
      >
        <div className="relative overflow-hidden bg-gradient-to-r from-[#0B2545] via-[#12345A] to-[#1677C8] px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0">
          <AdminCurvedWave variant="subtle" className="absolute right-0 top-0 h-full w-64" />
          <div className="relative min-w-0">
            {eyebrow && (
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8CD6FF]">
                {eyebrow}
              </p>
            )}
            <h3 className="text-lg font-bold text-white truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <AdminModal
      open={open}
      onClose={onCancel}
      eyebrow="Action Confirmation"
      title={title}
      maxWidthClass="max-w-md"
    >
      <div className="p-6 space-y-5">
        <div className="text-[13.5px] text-[#708198] leading-relaxed">{message}</div>
        <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t border-[#E4EAF1]">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={adminBtnSecondaryCls}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={variant === 'danger' ? adminBtnDangerCls : adminBtnPrimaryCls}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </AdminModal>
  );
}

export function AdminToggleSwitch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F4F7FB]/70 px-3.5 py-2.5 cursor-pointer hover:border-[#1677C8]/40 transition-colors">
      <div className="min-w-0">
        <span className="block text-[13px] font-semibold text-[#172B42]">{label}</span>
        {hint && <span className="block text-[11px] text-[#708198] mt-0.5">{hint}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer ${
          checked ? 'bg-[#1677C8]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export function AdminSegmentedTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<{ key: T; label: string; count?: number; icon?: LucideIcon }>;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-white border border-[#E4EAF1] p-1 shadow-[0_2px_8px_rgba(11,37,69,0.04)]">
      {options.map((opt) => {
        const active = value === opt.key;
        const Icon = opt.icon;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold transition-all cursor-pointer ${
              active
                ? 'bg-gradient-to-r from-[#12345A] to-[#1677C8] text-white shadow-sm'
                : 'text-[#708198] hover:text-[#172B42] hover:bg-[#F4F7FB]'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" />}
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`admin-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F4F7FB] text-[#12345A]'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
