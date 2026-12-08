import { Loader2 } from 'lucide-react';
import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'teal'
  | 'success'
  | 'softGreen'
  | 'softAmber'
  | 'secondary'
  | 'ghost'
  | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#0284C7] via-[#4F46E5] to-[#9333EA] text-white border border-[#00E5FF]/55 hover:brightness-110 active:brightness-95 font-semibold shadow-[0_0_24px_rgba(0,229,255,0.34),0_0_28px_rgba(168,85,247,0.3)]',
  teal: 'bg-gradient-to-r from-[#0369A1] to-[#6D28D9] text-white border border-[#38BDF8]/50 hover:brightness-110 font-semibold shadow-[0_0_18px_rgba(56,189,248,0.28)]',
  success:
    'bg-[#15803D] text-white border border-[#22C55E]/60 hover:bg-[#166534] font-semibold',
  softGreen:
    'bg-[#F0FDF4] text-[#15803D] border border-[#86EFAC] hover:bg-[#DCFCE7] font-semibold',
  softAmber:
    'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] hover:bg-[#FDE68A] font-semibold',
  secondary:
    'bg-[#0B1024] text-white border border-[#38BDF8]/40 hover:border-[#00E5FF] hover:bg-[#111938] font-semibold shadow-[0_0_14px_rgba(0,229,255,0.12)]',
  ghost:
    'bg-transparent text-[#CBD5E1] border border-transparent hover:bg-white/10 hover:text-white font-medium',
  danger:
    'bg-[#FEF2F2] text-[#B91C1C] border border-[#FCA5A5] hover:bg-[#FEE2E2] font-semibold',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 py-2 text-xs',
  md: 'min-h-[44px] px-4.5 py-2 text-sm',
  lg: 'min-h-[48px] px-6 py-2.5 text-base',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      className = '',
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || loading);
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={`inline-flex items-center justify-center gap-2 rounded-full leading-[1.35] transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...rest}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
