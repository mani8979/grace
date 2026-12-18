import { useEffect, useState } from 'react';
import { ExternalLink, FileDown, FileText, Loader2, X } from 'lucide-react';

interface BrochurePreviewModalProps {
  open: boolean;
  title: string;
  pdfUrl: string;
  downloading?: boolean;
  error?: string | null;
  onClose: () => void;
  onDownload: () => void;
}

export function BrochurePreviewModal({
  open,
  title,
  pdfUrl,
  downloading = false,
  error = null,
  onClose,
  onDownload,
}: BrochurePreviewModalProps) {
  const [frameLoaded, setFrameLoaded] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFrameLoaded(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, pdfUrl, onClose]);

  if (!open || !pdfUrl) return null;

  const iframeSrc = pdfUrl.includes('#') ? pdfUrl : `${pdfUrl}#view=FitH`;

  return (
    <div
      data-testid="brochure-preview-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} PDF Brochure Preview`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-2 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative flex h-[92vh] sm:h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#E2E8EF]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#173B70] px-4 py-3 text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-[#DDF5FA]">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#DDF5FA]/90">
                PDF Brochure Preview
              </p>
              <h3 className="font-heading text-sm sm:text-[15px] font-bold text-white truncate">
                {title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="modal-download-brochure-btn"
              disabled={downloading}
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#20B7D5] hover:bg-[#32A5E8] px-3.5 py-2 font-heading text-[12.5px] font-semibold text-slate-950 transition-colors cursor-pointer disabled:opacity-70"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <FileDown className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{downloading ? 'Downloading...' : 'Download PDF'}</span>
            </button>

            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open PDF in New Tab"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 px-3 py-2 font-heading text-[12.5px] font-semibold text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Open</span>
            </a>

            <button
              type="button"
              data-testid="modal-close-brochure-btn"
              onClick={onClose}
              aria-label="Close brochure preview"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border-b border-red-200 px-4 py-2 text-[12.5px] text-red-800 flex items-center justify-between gap-2 shrink-0"
          >
            <span>{error}</span>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline whitespace-nowrap"
            >
              Open Directly
            </a>
          </div>
        )}

        {/* PDF Viewer Body */}
        <div className="relative flex-1 min-h-0 bg-[#525659]">
          {!frameLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 text-[13px] pointer-events-none">
              <Loader2 className="w-6 h-6 animate-spin text-[#DDF5FA]" />
              <span>Loading PDF brochure preview...</span>
            </div>
          )}
          <iframe
            data-testid="brochure-preview-iframe"
            src={iframeSrc}
            title={`${title} PDF Brochure`}
            onLoad={() => setFrameLoaded(true)}
            className="h-full w-full border-0 bg-[#525659]"
          />
        </div>

        {/* Mobile / fallback footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8EF] bg-[#F5F7FA] px-4 py-2 text-[11.5px] text-[#55565A] shrink-0">
          <span>Preview the full brochure above before downloading.</span>
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-heading font-semibold text-[#176BA0] hover:text-[#173B70] hover:underline"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Open in New Tab</span>
          </a>
        </div>
      </div>
    </div>
  );
}
