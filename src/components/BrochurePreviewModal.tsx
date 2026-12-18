import { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileDown, FileText, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

interface BrochurePreviewModalProps {
  open: boolean;
  title: string;
  pdfUrl: string;
  downloading?: boolean;
  error?: string | null;
  onClose: () => void;
  onDownload: () => void;
}

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

export function BrochurePreviewModal({
  open,
  title,
  pdfUrl,
  downloading = false,
  error = null,
  onClose,
  onDownload,
}: BrochurePreviewModalProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pagesContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

  const [loadingPdf, setLoadingPdf] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);

  // Lock body scroll & close on Escape
  useEffect(() => {
    if (!open) return;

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
  }, [open, onClose]);

  // Measure available viewer width responsively
  useEffect(() => {
    if (!open) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const measure = () => {
      const next = Math.max(240, Math.floor(el.clientWidth - 24));
      setContainerWidth((prev) => (Math.abs(prev - next) >= 4 ? next : prev));
    };
    measure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open]);

  // Lazy-load pdfjs-dist & fetch PDF bytes when modal opens (works on Android, iOS & Desktop)
  useEffect(() => {
    if (!open || !pdfUrl) return;

    let cancelled = false;
    const abortCtrl = new AbortController();
    let loadingTask: { destroy: () => Promise<void> } | null = null;

    setLoadingPdf(true);
    setRenderError(null);
    setNumPages(0);
    setZoom(1);
    pdfDocRef.current = null;

    if (pagesContainerRef.current) {
      pagesContainerRef.current.innerHTML = '';
    }

    (async () => {
      try {
        const [pdfjs, workerMod, response] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
          fetch(pdfUrl, { signal: abortCtrl.signal, credentials: 'include' }),
        ]);

        if (!response.ok) {
          throw new Error(`Unable to load PDF brochure (HTTP ${response.status}).`);
        }

        const bytes = new Uint8Array(await response.arrayBuffer());
        if (cancelled) return;

        pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
        const task = pdfjs.getDocument({ data: bytes });
        loadingTask = task;

        const doc = await task.promise;
        if (cancelled) {
          await task.destroy();
          return;
        }

        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return;
        setRenderError(
          err instanceof Error
            ? err.message
            : 'Unable to display the PDF preview in this browser.'
        );
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    })();

    return () => {
      cancelled = true;
      abortCtrl.abort();
      pdfDocRef.current = null;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [open, pdfUrl]);

  // Render every PDF page onto crisp Retina-scaled canvases
  useEffect(() => {
    const doc = pdfDocRef.current;
    const host = pagesContainerRef.current;
    if (!open || !doc || !host || numPages <= 0 || containerWidth <= 0) return;

    let cancelled = false;
    const renderTasks: RenderTask[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2.2);
    const maxFitWidth = Math.min(containerWidth, 920);

    host.innerHTML = '';

    (async () => {
      for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
        if (cancelled) break;
        const page = await doc.getPage(pageNo);
        if (cancelled) break;

        const unscaled = page.getViewport({ scale: 1 });
        const fitScale = maxFitWidth / unscaled.width;
        const displayViewport = page.getViewport({ scale: fitScale * zoom });
        const backingViewport = page.getViewport({ scale: fitScale * zoom * dpr });

        const wrapper = document.createElement('div');
        wrapper.className =
          'relative mx-auto overflow-hidden rounded-lg bg-white shadow-xl border border-black/15';
        wrapper.style.width = `${Math.floor(displayViewport.width)}px`;
        wrapper.setAttribute('data-pdf-page', String(pageNo));

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(backingViewport.width);
        canvas.height = Math.floor(backingViewport.height);
        canvas.style.width = `${Math.floor(displayViewport.width)}px`;
        canvas.style.height = `${Math.floor(displayViewport.height)}px`;
        canvas.style.display = 'block';

        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        wrapper.appendChild(canvas);

        if (doc.numPages > 1) {
          const badge = document.createElement('div');
          badge.className =
            'pointer-events-none absolute bottom-2 right-2 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10.5px] font-semibold text-white';
          badge.textContent = `Page ${pageNo} / ${doc.numPages}`;
          wrapper.appendChild(badge);
        }

        host.appendChild(wrapper);

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport: backingViewport,
        });
        renderTasks.push(task);

        try {
          await task.promise;
        } catch (err) {
          if (cancelled) break;
          const isCancel =
            err && typeof err === 'object' && 'name' in err && err.name === 'RenderingCancelledException';
          if (!isCancel) {
            setRenderError('Unable to render PDF pages. You can open or download the PDF directly.');
            break;
          }
        }
      }
    })();

    return () => {
      cancelled = true;
      for (const task of renderTasks) {
        try {
          task.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [open, numPages, zoom, containerWidth]);

  if (!open || !pdfUrl) return null;

  const combinedError = error || renderError;

  return (
    <div
      data-testid="brochure-preview-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} PDF Brochure Preview`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-2 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative flex h-[92dvh] sm:h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#E2E8EF]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#173B70] px-3.5 py-3 sm:px-4 text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/12 text-[#DDF5FA]">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#DDF5FA]/90">
                PDF Brochure Preview
                {numPages > 0 ? ` · ${numPages} ${numPages === 1 ? 'Page' : 'Pages'}` : ''}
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

        {/* Zoom Toolbar (shows once pages are loaded) */}
        {numPages > 0 && (
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8EF] bg-[#F5F7FA] px-3.5 py-1.5 text-[12px] text-[#173B70] shrink-0">
            <span className="font-medium text-[#55565A]">
              Scroll to view all {numPages} {numPages === 1 ? 'page' : 'pages'}
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom out"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8EF] bg-white hover:bg-[#DDF5FA] disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Reset zoom to fit screen"
                onClick={() => setZoom(1)}
                className="min-w-[48px] rounded-lg px-1.5 py-1 font-mono text-[11.5px] font-semibold hover:bg-white cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E8EF] bg-white hover:bg-[#DDF5FA] disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {combinedError && (
          <div
            role="alert"
            className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-[12.5px] text-red-800 flex flex-wrap items-center justify-between gap-2 shrink-0"
          >
            <span>{combinedError}</span>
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

        {/* Scrollable Canvas Viewer Body — works on Android Chrome, iOS Safari & Desktop */}
        <div
          ref={scrollContainerRef}
          className="relative flex-1 min-h-0 overflow-auto overscroll-contain bg-[#3b4046] p-3"
        >
          {loadingPdf && (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2.5 text-white/90 text-[13px]">
              <Loader2 className="w-6 h-6 animate-spin text-[#DDF5FA]" />
              <span>Loading PDF brochure pages...</span>
            </div>
          )}

          {!loadingPdf && !renderError && numPages === 0 && (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-center text-white/90 text-[13px] px-4">
              <p>Tap Open in New Tab or Download PDF to view this brochure.</p>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 font-heading text-[12.5px] font-semibold text-[#173B70]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open PDF</span>
              </a>
            </div>
          )}

          <div
            ref={pagesContainerRef}
            data-testid="brochure-pdf-pages"
            className="flex flex-col items-center gap-3 pb-2"
          />
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8EF] bg-[#F5F7FA] px-3.5 sm:px-4 py-2 text-[11.5px] text-[#55565A] shrink-0">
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
