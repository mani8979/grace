import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
}

interface ResponsiveFilterSelectProps {
  ariaLabel: string;
  modalTitle: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  testId?: string;
}

/** Accessible dropdown on desktop and clean popup sheet on mobile viewports. */
export function ResponsiveFilterSelect({
  ariaLabel,
  modalTitle,
  value,
  options,
  onChange,
  testId,
}: ResponsiveFilterSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mobileDialogRef = useRef<HTMLDivElement | null>(null);

  const activeOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) return;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const prevOverflow = document.body.style.overflow;
    if (isMobile) {
      document.body.style.overflow = 'hidden';
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (mobileDialogRef.current?.contains(target)) return;
      setOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });

    return () => {
      if (isMobile) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid={testId}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-3.5 py-2.5 bg-white border border-[#D4DDE7] hover:border-[#1264A0]/55 text-[13px] text-[#1C2733] rounded-xl focus:outline-none focus:border-[#1264A0] transition-colors flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className="truncate">{activeOption?.label || value}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#55565A] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#1264A0]' : ''
          }`}
        />
      </button>

      {/* Desktop floating menu */}
      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="hidden md:block absolute left-0 top-full mt-1.5 z-40 min-w-full w-max max-w-[360px] max-h-72 overflow-y-auto rounded-xl border border-[#D4DDE7] bg-white p-1.5 shadow-xl"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => handleSelect(opt.value)}
                className={`w-full px-3 py-2 rounded-lg text-left text-[13px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#DDF5FA]/70 font-semibold text-[#173B70]'
                    : 'text-[#1C2733] hover:bg-[#F5F7FA]'
                }`}
              >
                <span className="leading-snug">{opt.label}</span>
                {selected && <Check className="w-4 h-4 text-[#1264A0] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Mobile clean popup sheet via portal */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={mobileDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={modalTitle}
            data-testid={testId ? `${testId}-mobile-popup` : undefined}
            className="fixed inset-0 z-[110] md:hidden flex items-end justify-center bg-slate-950/60 backdrop-blur-[1.5px]"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-lg rounded-t-2xl bg-white shadow-2xl border-t border-[#E2E8EF] overflow-hidden max-h-[75dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 bg-[#173B70] px-4 py-3.5 text-white shrink-0">
                <h3 className="font-heading text-[15px] font-bold !text-white truncate">{modalTitle}</h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={`Close ${modalTitle}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div
                role="listbox"
                aria-label={ariaLabel}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 space-y-1 bg-white"
              >
                {options.map((opt) => {
                  const selected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl text-left text-[13.5px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#DDF5FA]/75 font-semibold text-[#173B70] border border-[#176BA0]/30'
                          : 'text-[#1C2733] hover:bg-[#F5F7FA] border border-transparent'
                      }`}
                    >
                      <span className="leading-snug break-words">{opt.label}</span>
                      {selected && <Check className="w-4 h-4 text-[#1264A0] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
