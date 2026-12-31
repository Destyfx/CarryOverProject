'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useState } from 'react';

interface WelcomeScreenProps {
  onStartFresh: () => void;
  onStartWithExamples: () => void;
}

export default function WelcomeScreen({
  onStartFresh,
  onStartWithExamples,
}: WelcomeScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <main className="min-h-screen bg-[#F6F7F6] flex flex-col">
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16 flex items-center">
        <div className="grid w-full grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Calm Editorial Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-xs sm:text-sm text-[#525C57] tracking-wide mb-5">
              Carryover by Destiny Eze
            </p>

            <h1
              className="font-display text-[clamp(2.25rem,4.5vw,3.5rem)] font-medium leading-[1.1] tracking-[-0.02em] text-[#1E2421] mb-6"
              style={{ textWrap: 'balance' }}
            >
              Turn unfinished 2026 goals into a calm 2027 plan.
            </h1>

            <p className="text-base sm:text-[17px] leading-[1.65] text-[#525C57] max-w-[54ch] mb-8">
              An unfinished goal is not a failure. Take a quiet hour to look back
              honestly, choose what still matters, and build a realistic roadmap
              that actually fits your weeks.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-10">
              <button
                type="button"
                onClick={onStartFresh}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2F5D50] px-6 py-3.5 text-sm sm:text-base font-medium text-white hover:bg-[#264D42] transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
              >
                <span>Start my 2026 review</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartWithExamples}
                className="inline-flex items-center justify-center px-3 py-3 text-sm font-medium text-[#2F5D50] hover:text-[#1E2421] underline underline-offset-4 decoration-[#2F5D50]/30 hover:decoration-[#1E2421] transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
              >
                Try with example goals
              </button>
            </div>

            <div className="border-t border-[#DFE3E0] pt-6">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#525C57]">
                <span>1. Review</span>
                <span aria-hidden="true">·</span>
                <span>2. Decide</span>
                <span aria-hidden="true">·</span>
                <span>3. Define</span>
                <span aria-hidden="true">·</span>
                <span>4. Plan</span>
                <span aria-hidden="true">·</span>
                <span>5. Check in</span>
              </div>
              <p className="mt-2.5 text-xs text-[#6B7570]">
                Saved automatically in your browser. No streaks, no red warnings,
                no guilt.
              </p>
            </div>
          </motion.div>

          {/* Serene Still Life Visual Column */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex"
          >
            <div className="relative w-full min-h-[260px] sm:min-h-[340px] lg:min-h-[460px] overflow-hidden rounded-2xl border border-[#DFE3E0] bg-[#E9ECE9]">
              {!imgFailed ? (
                <Image
                  src="/images/calm-morning-notebook.jpg"
                  alt="An open linen notebook resting beside a matte sage ceramic mug and wooden pen on a calm pale stone desk in morning light"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center text-[#525C57]">
                  <BookOpen className="h-10 w-10 mb-3 opacity-60" />
                  <p className="font-display text-lg text-[#1E2421]">
                    Carryover by Destiny Eze
                  </p>
                  <p className="text-sm mt-1">
                    A quiet space for your 2027 plan
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </main>
  );
}
