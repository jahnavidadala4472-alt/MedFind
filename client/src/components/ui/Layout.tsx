import React from 'react';
import { Header } from '../Header';
import { SafetyBanner } from '../SafetyBanner';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col text-white">
      <Header />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SafetyBanner />
    </div>
  );
}
