import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'aside';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PAD_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6 sm:p-8',
};

export function Card({
  as: Tag = 'div',
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <Tag className={`medfind-card ${PAD_CLASSES[padding]} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}
