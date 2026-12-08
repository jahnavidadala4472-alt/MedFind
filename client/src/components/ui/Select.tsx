import React from 'react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, id, className = '', children, ...rest }, ref) => {
    return (
      <div className="inline-flex items-center gap-2">
        {label && (
          <label htmlFor={id} className="text-xs font-semibold text-[#94A3B8] whitespace-nowrap">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={id}
          className={`hud-well min-h-[44px] rounded-full px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:border-[#00E5FF]/60 focus:border-[#00E5FF] ${className}`}
          {...rest}
        >
          {children}
        </select>
      </div>
    );
  }
);

Select.displayName = 'Select';
