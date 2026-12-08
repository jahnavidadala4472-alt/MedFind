import React from 'react';
import { Card } from './Card';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Card padding="lg" className="text-center">
      {icon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#00E5FF]/45 bg-[#071128] text-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.2)]">
          {icon}
        </div>
      )}
      <h2 className="mf-section-title">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#CBD5E1]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </Card>
  );
}
