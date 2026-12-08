import React from 'react';
import { DemoDataBadge } from '../DemoDataBadge';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  showDemoBadge?: boolean;
  actions?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  showDemoBadge = false,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="mf-page-title">{title}</h1>
          {showDemoBadge && <DemoDataBadge />}
        </div>
        {subtitle && <p className="text-sm text-[#CBD5E1]">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
