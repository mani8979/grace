import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
}

interface ResponsiveFilterSelectProps {
  ariaLabel: string;
  modalTitle?: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  testId?: string;
}

/** Accessible clean floating dropdown across mobile, tablet, and desktop. */
export function ResponsiveFilterSelect({
  ariaLabel,
  value,
  options,
  onChange,
  testId,
}: ResponsiveFilterSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const activeOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      setOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });

    return () => {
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
        className={`w-full px-3.5 py-2.5 bg-white border text-[13px] text-[#1C2733] rounded-xl focus:outline-none transition-colors flex items-center justify-between gap-2 text-left cursor-pointer ${
          open ? 'border-[#1264A0] ring-2 ring-[#1264A0]/12' : 'border-[#D4DDE7] hover:border-[#1264A0]/55'
        }`}
      >
        <span className="truncate">{activeOption?.label || value}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#55565A] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#1264A0]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          data-testid={testId ? `${testId}-dropdown` : undefined}
          className="absolute left-0 top-full mt-1.5 z-50 w-full sm:min-w-full sm:w-max sm:max-w-[380px] max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-[#D4DDE7] bg-white p-1.5 shadow-[0_14px_34px_-10px_rgba(16,44,82,0.22)]"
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
                className={`w-full px-3 py-2.5 rounded-lg text-left text-[13px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#DDF5FA]/75 font-semibold text-[#173B70]'
                    : 'text-[#1C2733] hover:bg-[#F5F7FA]'
                }`}
              >
                <span className="leading-snug break-words">{opt.label}</span>
                {selected && <Check className="w-4 h-4 text-[#1264A0] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
