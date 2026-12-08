import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, className = '', ...rest }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-[#E2E8F0]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={id}
          aria-invalid={Boolean(error) || undefined}
          className={`hud-well min-h-[44px] w-full rounded-[12px] px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] transition-colors duration-150 focus:border-[#00E5FF] disabled:opacity-60 ${
            error ? 'border-[#FCA5A5]' : ''
          } ${className}`}
          {...rest}
        />
        {error && <p className="mt-1 text-xs font-medium text-[#FCA5A5]">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
