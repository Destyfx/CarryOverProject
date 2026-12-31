'use client';

import {
  BookOpen,
  CalendarDays,
  Compass,
  GitBranch,
  Map,
  Target,
} from 'lucide-react';
import { AppStep } from '@/lib/types';

interface AppHeaderProps {
  activeStep: AppStep;
  onSelectStep: (step: AppStep) => void;
}

const NAV_ITEMS: Array<{
  id: AppStep;
  label: string;
  Icon: typeof BookOpen;
}> = [
  { id: 'review', label: 'Review', Icon: BookOpen },
  { id: 'decide', label: 'Decide', Icon: GitBranch },
  { id: 'define', label: 'Define', Icon: Target },
  { id: 'plan', label: 'Plan', Icon: Compass },
  { id: 'roadmap', label: 'Roadmap', Icon: Map },
];

export default function AppHeader({
  activeStep,
  onSelectStep,
}: AppHeaderProps) {
  return (
    <>
      {/* Top Bar Contract: exactly 3 zones — Wordmark | 5 Nav Links | 1 Primary Action */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#DFE3E0] bg-[#F6F7F6]/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onSelectStep('roadmap')}
            className="font-display text-lg font-medium tracking-tight text-[#1E2421] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Carryover
          </button>

          <nav
            aria-label="Planning steps"
            className="hidden md:flex items-center gap-6 text-sm"
          >
            {NAV_ITEMS.map(({ id, label }) => {
              const isActive = activeStep === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectStep(id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'font-medium text-[#1E2421]'
                      : 'text-[#525C57] hover:text-[#1E2421]'
                  }`}
                >
                  {label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#2F5D50]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => onSelectStep('check-in')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[38px] transition-colors cursor-pointer ${
              activeStep === 'check-in'
                ? 'bg-[#22453B] text-white'
                : 'bg-[#2F5D50] text-white hover:bg-[#264D42]'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Check in</span>
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Natural Thumb Zone, compact <= 15% combined with header) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#DFE3E0] bg-white/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-[56px]">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeStep === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectStep(id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#2F5D50] font-medium'
                    : 'text-[#525C57] hover:text-[#1E2421]'
                }`}
              >
                <Icon
                  className="h-[19px] w-[19px]"
                  strokeWidth={isActive ? 2.1 : 1.75}
                  aria-hidden="true"
                />
                <span className="text-[11px] leading-none tracking-tight">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
