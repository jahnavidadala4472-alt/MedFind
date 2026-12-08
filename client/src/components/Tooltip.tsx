import { HelpCircle } from 'lucide-react';
import { useId, useState } from 'react';

export function InfoTooltip({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? tipId : undefined}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#93C5FD] hover:bg-white/10 hover:text-white"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-[12px] border border-[#00E5FF]/50 bg-[#050814] px-3 py-2 text-xs font-normal leading-relaxed text-white shadow-[0_0_24px_rgba(0,229,255,0.28)]"
        >
          {text}
        </span>
      )}
    </span>
  );
}
