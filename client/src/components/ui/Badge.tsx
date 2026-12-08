import React from 'react';

export type BadgeTone = 'neutral' | 'teal' | 'amber' | 'green' | 'blue' | 'red';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-[#38BDF8]/30 bg-[#0A1026] text-[#E2E8F0]',
  teal: 'border-[#00E5FF]/50 bg-[#081634] text-[#67E8F9]',
  amber: 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]',
  green: 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]',
  blue: 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]',
  red: 'border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  nowrap?: boolean;
}

export function Badge({
  tone = 'neutral',
  nowrap = true,
  className = '',
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-[1.4] ${
        nowrap ? 'whitespace-nowrap' : ''
      } ${TONE_CLASSES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
}
