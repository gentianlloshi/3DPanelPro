/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import {
  ONBOARDING_STEPS,
  markOnboardingCompleted,
} from './onboardingSteps';

export interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);

  const currentStep = ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === ONBOARDING_STEPS.length - 1;

  useEffect(() => {
    if (!isOpen) return;

    const updateSpotlight = () => {
      const target =
        document.querySelector(currentStep.selector) ??
        document.querySelector(`[data-tour="${currentStep.dataTour}"]`);
      if (!target) {
        setSpotlight(null);
        return;
      }
      const rect = target.getBoundingClientRect();
      setSpotlight({
        top: Math.max(4, rect.top - 4),
        left: Math.max(4, rect.left - 4),
        width: rect.width + 8,
        height: rect.height + 8,
      });
    };

    updateSpotlight();
    window.addEventListener('resize', updateSpotlight);
    window.addEventListener('scroll', updateSpotlight, true);
    return () => {
      window.removeEventListener('resize', updateSpotlight);
      window.removeEventListener('scroll', updateSpotlight, true);
    };
  }, [isOpen, currentStep]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markOnboardingCompleted();
        onClose();
      } else if (e.key === 'ArrowRight') {
        if (!isLast) setStepIndex((i) => i + 1);
      } else if (e.key === 'ArrowLeft') {
        if (!isFirst) setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isFirst, isLast, onClose]);

  if (!isOpen) return null;

  const handleFinish = () => {
    markOnboardingCompleted();
    onComplete?.();
    onClose();
  };

  const handleSkip = () => {
    markOnboardingCompleted();
    onClose();
  };

  // Compute popover position near spotlight, or centered fallback
  const popoverStyle: React.CSSProperties = spotlight
    ? {
        top:
          spotlight.top + spotlight.height + 210 < window.innerHeight
            ? spotlight.top + spotlight.height + 12
            : Math.max(16, spotlight.top - 196),
        left: Math.min(
          Math.max(16, spotlight.left),
          Math.max(16, window.innerWidth - 360)
        ),
      }
    : {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={`Tur Udhëzues: ${currentStep.title}`}
      className="fixed inset-0 z-50 pointer-events-none select-none"
    >
      {/* Spotlight highlight frame */}
      {spotlight && (
        <div
          aria-hidden="true"
          className="fixed rounded-xl border-2 border-blue-400 shadow-[0_0_0_9999px_rgba(9,9,11,0.58)] transition-all duration-300 ease-out pointer-events-none"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      )}

      {/* Animated Popover Card */}
      <div
        style={popoverStyle}
        className="fixed w-[340px] max-w-[calc(100vw-2rem)] bg-zinc-900 text-zinc-100 border border-zinc-700 rounded-2xl shadow-2xl p-4 pointer-events-auto transition-all duration-200 ease-out"
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-400">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-blue-400">
                Hapi {stepIndex + 1} nga {ONBOARDING_STEPS.length}
              </div>
              <h3 className="text-sm font-bold text-white leading-tight">
                {currentStep.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            aria-label="Mbyll turin udhëzues"
            className="p-1 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed mb-4">
          {currentStep.description}
        </p>

        {/* Progress dots */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800">
          <button
            type="button"
            onClick={handleSkip}
            className="text-[11px] font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
          >
            Kalo Turin
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                <span>Prapa</span>
              </button>
            )}
            <button
              type="button"
              onClick={isLast ? handleFinish : () => setStepIndex((i) => i + 1)}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-sm transition-colors cursor-pointer"
            >
              <span>{isLast ? 'Përfundo' : 'Tjetra'}</span>
              {!isLast && <ArrowRight className="w-3 h-3" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
