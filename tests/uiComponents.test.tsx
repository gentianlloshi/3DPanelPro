import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AppTooltip } from '../src/components/ui/AppTooltip';
import { OnboardingTour } from '../src/features/onboarding/OnboardingTour';
import {
  ONBOARDING_STORAGE_KEY,
  ONBOARDING_STEPS,
  isOnboardingCompleted,
  resetOnboardingCompleted,
} from '../src/features/onboarding/onboardingSteps';
import { UserGuideModal } from '../src/components/modals/UserGuideModal';
import { UnifiedViewportHUD } from '../src/components/shared/UnifiedViewportHUD';

describe('UI Education System: AppTooltip, OnboardingTour & UserGuideModal', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('1. AppTooltip renders content and hotkey badge on hover after delayDuration', () => {
    vi.useFakeTimers();
    render(
      <AppTooltip content="Fshih Dyert për inspektim" hotkey="H" delayDuration={300}>
        <button type="button">Fshih Dyert</button>
      </AppTooltip>
    );

    const btn = screen.getByRole('button', { name: 'Fshih Dyert' });
    expect(screen.queryByRole('tooltip')).toBeNull();

    fireEvent.mouseEnter(btn);
    act(() => {
      vi.advanceTimersByTime(300);
    });

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toBeTruthy();
    expect(tooltip.getAttribute('data-state')).toBe('visible');
    expect(tooltip.textContent).toContain('Fshih Dyert për inspektim');
    expect(tooltip.textContent).toContain('H');

    fireEvent.mouseLeave(btn);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('2. OnboardingTour navigates through all 6 steps and saves completion in localStorage', () => {
    resetOnboardingCompleted();
    expect(isOnboardingCompleted()).toBe(false);

    const onClose = vi.fn();
    const onComplete = vi.fn();
    render(<OnboardingTour isOpen={true} onClose={onClose} onComplete={onComplete} />);

    expect(screen.getByText(/Hapi 1 nga 6/i)).toBeTruthy();
    expect(screen.getByText(ONBOARDING_STEPS[0].title)).toBeTruthy();

    for (let i = 0; i < ONBOARDING_STEPS.length - 1; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Tjetra/i }));
    }

    expect(screen.getByText(/Hapi 6 nga 6/i)).toBeTruthy();
    expect(screen.getByText(ONBOARDING_STEPS[5].title)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Përfundo/i }));
    expect(isOnboardingCompleted()).toBe(true);
    expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('true');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('3. OnboardingTour skip button marks onboarding completed in localStorage', () => {
    const onClose = vi.fn();
    render(<OnboardingTour isOpen={true} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: /Kalo Turin/i }));
    expect(localStorage.getItem(ONBOARDING_STORAGE_KEY)).toBe('true');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('4. UserGuideModal renders all 5 tabs and switches content cleanly', () => {
    const onClose = vi.fn();
    const onStartTour = vi.fn();
    render(<UserGuideModal isOpen={true} onClose={onClose} onStartTour={onStartTour} />);

    expect(screen.getByText(/Standardet Inxhinierike të Kuzhinës Modulare/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Shkurtesat \(Hotkeys\)/i }));
    expect(screen.getByText(/Ndërto modelin në 3ds Max/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Nesting & Kostoja/i }));
    expect(screen.getByText(/Optimizimi i Fletëve/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Fillo Turin Udhëzues/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onStartTour).toHaveBeenCalledTimes(1);
  });

  it('5. UnifiedViewportHUD toggles doorsHidden with H key and doorsOpen with Space key', () => {
    const onToggleDoorsHidden = vi.fn();
    const onToggleDoorsOpen = vi.fn();
    render(
      <UnifiedViewportHUD
        doorsHidden={false}
        onToggleDoorsHidden={onToggleDoorsHidden}
        doorsOpen={false}
        onToggleDoorsOpen={onToggleDoorsOpen}
        showGrid={true}
        onToggleGrid={vi.fn()}
        exportTransparent={true}
        onToggleExportTransparent={vi.fn()}
        onSetCameraPreset={vi.fn()}
        onOpenAiModal={vi.fn()}
        onExportPng={vi.fn()}
        onCopyPng={vi.fn()}
      />
    );

    fireEvent.keyDown(window, { key: 'h' });
    expect(onToggleDoorsHidden).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(onToggleDoorsOpen).toHaveBeenCalledTimes(1);
  });

  it('6. UnifiedViewportHUD ignores H and Space shortcuts when focus is inside an <input>', () => {
    const onToggleDoorsHidden = vi.fn();
    const onToggleDoorsOpen = vi.fn();
    render(
      <div>
        <input aria-label="Test input" />
        <UnifiedViewportHUD
          doorsHidden={false}
          onToggleDoorsHidden={onToggleDoorsHidden}
          doorsOpen={false}
          onToggleDoorsOpen={onToggleDoorsOpen}
          showGrid={true}
          onToggleGrid={vi.fn()}
          exportTransparent={true}
          onToggleExportTransparent={vi.fn()}
          onSetCameraPreset={vi.fn()}
          onOpenAiModal={vi.fn()}
          onExportPng={vi.fn()}
          onCopyPng={vi.fn()}
        />
      </div>
    );

    const input = screen.getByLabelText('Test input');
    fireEvent.keyDown(input, { key: 'h' });
    fireEvent.keyDown(input, { code: 'Space', key: ' ' });

    expect(onToggleDoorsHidden).not.toHaveBeenCalled();
    expect(onToggleDoorsOpen).not.toHaveBeenCalled();
  });
});
