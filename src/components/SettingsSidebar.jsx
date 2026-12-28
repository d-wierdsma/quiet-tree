import React from 'react';
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack
} from '@ui-sdk/react/slider';
import { Toggle } from '@ui-sdk/react/toggle';
import { Radio, RadioGroup } from '@ui-sdk/react/radio';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { THEME_LIST } from '../themes';

const NOISE_ALERT_OPTIONS = [
  { value: 'none', label: 'No sound' },
  { value: 'beep', label: 'Beep' },
  { value: 'shush', label: 'Shush' }
];

function MicrophoneGlyph({ active, noiseLevel }) {
  const pulseScale = active ? 1 + Math.min(noiseLevel * 0.25, 0.22) : 1;
  return (
    <div className="relative flex h-[62px] w-[62px] items-center justify-center">
      {active && (
        <span
          className="pointer-events-none absolute inset-0 rounded-full bg-white/15 transition-transform duration-75"
          style={{ transform: `scale(${pulseScale})` }}
        />
      )}
      <svg
        viewBox="0 0 64 64"
        className={`h-[56px] w-[56px] transition-colors duration-200 ${
          active ? 'text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.45)]' : 'text-[#c9aaaa]'
        }`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="23" y="10" width="18" height="29" rx="9" />
        <line x1="23.5" y1="21" x2="40.5" y2="21" strokeWidth="1.9" />
        <path d="M16 30a16 16 0 0 0 32 0" />
        <line x1="32" y1="46" x2="32" y2="55" />
        <line x1="23" y1="55" x2="41" y2="55" />
        {!active && <line x1="12" y1="52" x2="52" y2="12" strokeWidth="2.2" />}
      </svg>
    </div>
  );
}

function AlertCheckGlyph({ enabled }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={`h-[44px] w-[44px] transition-colors duration-200 ${
        enabled ? 'text-[#f0dede]' : 'text-[#b89696]/50'
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="19" />
      {enabled ? (
        <path d="M15.5 24.5l5.8 5.8L33 18.5" strokeWidth="2.5" />
      ) : (
        <path d="M17.5 17.5l13 13M30.5 17.5l-13 13" strokeWidth="2.1" />
      )}
    </svg>
  );
}

export function SettingsSidebar({
  open,
  onToggleOpen,
  micActive,
  micBusy,
  noiseLevel,
  onToggleMic,
  sensitivity,
  onSensitivityChange,
  total,
  onTotalChange,
  themeId,
  onThemeChange,
  noiseAlertEnabled,
  onNoiseAlertEnabledChange,
  noiseAlertMode,
  onNoiseAlertModeChange,
  onPreviewAlert
}) {
  return (
    <>
      {/* Collapse / Expand tab attached to the sidebar edge */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label={open ? 'Hide settings panel' : 'Show settings panel'}
        className={`fixed top-5 z-30 flex h-10 w-8 cursor-pointer items-center justify-center rounded-r-lg border border-l-0 border-white/15 text-rose-100/85 shadow-lg backdrop-blur-md transition-all duration-300 hover:text-white ${
          open ? 'left-[236px]' : 'left-0'
        }`}
        style={{ background: 'rgba(82, 22, 25, 0.92)' }}
      >
        {open ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {/* Main BouncyBalls-style burgundy settings sidebar */}
      <aside
        aria-label="QuietTree Settings"
        className={`fixed inset-y-0 left-0 z-20 flex w-[236px] flex-col items-center overflow-y-auto border-r border-white/10 px-6 py-7 text-center shadow-2xl backdrop-blur-md transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          background: 'linear-gradient(180deg, var(--sidebar-bg-top) 0%, var(--sidebar-bg-bottom) 100%)',
          color: 'var(--sidebar-text)'
        }}
      >
        {/* 1. MICROPHONE */}
        <section className="flex w-full flex-col items-center">
          <h2 className="mb-3 text-[15px] font-normal tracking-[0.12em] text-[#f7efef]">
            MICROPHONE
          </h2>
          <Toggle
            aria-label={micActive ? 'Turn off microphone' : 'Turn on microphone'}
            pressed={micActive}
            disabled={micBusy}
            onPressedChange={() => onToggleMic()}
            className="bb-icon-toggle"
          >
            <MicrophoneGlyph active={micActive} noiseLevel={noiseLevel} />
          </Toggle>
        </section>

        {/* 2. SENSITIVITY */}
        <section className="mt-8 flex w-full flex-col items-center">
          <h2 className="mb-2.5 text-[15px] font-normal tracking-[0.12em] text-[#f7efef]">
            SENSITIVITY
          </h2>
          <Slider
            className="bb-slider"
            min={0}
            max={100}
            step={1}
            value={sensitivity}
            onValueChange={(val) => onSensitivityChange(Array.isArray(val) ? val[0] : val)}
          >
            <SliderControl className="bb-slider-control">
              <SliderTrack className="bb-slider-track">
                <SliderIndicator className="bb-slider-indicator" />
                <SliderThumb className="bb-slider-thumb" aria-label="Microphone sensitivity" />
              </SliderTrack>
            </SliderControl>
          </Slider>
        </section>

        {/* 3. TOTAL */}
        <section className="mt-7 flex w-full flex-col items-center">
          <h2 className="mb-2.5 text-[15px] font-normal tracking-[0.12em] text-[#f7efef]">
            TOTAL
          </h2>
          <Slider
            className="bb-slider"
            min={10}
            max={100}
            step={1}
            value={total}
            onValueChange={(val) => onTotalChange(Array.isArray(val) ? val[0] : val)}
          >
            <SliderControl className="bb-slider-control">
              <SliderTrack className="bb-slider-track">
                <SliderIndicator className="bb-slider-indicator" />
                <SliderThumb className="bb-slider-thumb" aria-label="Tree canopy density" />
              </SliderTrack>
            </SliderControl>
          </Slider>
        </section>

        {/* 4. THEME */}
        <section className="mt-8 flex w-full flex-col items-center">
          <h2 className="mb-2.5 text-[15px] font-normal tracking-[0.12em] text-[#f7efef]">
            THEME
          </h2>
          <RadioGroup
            aria-label="Tree theme"
            value={themeId}
            onValueChange={onThemeChange}
            className="bb-radio-group"
          >
            {THEME_LIST.map((theme) => (
              <Radio key={theme.id} value={theme.id} className="bb-radio-item">
                {theme.name}
              </Radio>
            ))}
          </RadioGroup>
        </section>

        {/* 5. NOISE ALERT */}
        <section className="mt-8 flex w-full flex-col items-center pb-4">
          <h2 className="mb-3 text-[15px] font-normal tracking-[0.12em] text-[#f7efef]">
            NOISE ALERT
          </h2>
          <Toggle
            aria-label={noiseAlertEnabled ? 'Disable noise alert' : 'Enable noise alert'}
            pressed={noiseAlertEnabled}
            onPressedChange={onNoiseAlertEnabledChange}
            className="bb-icon-toggle mb-2.5"
          >
            <AlertCheckGlyph enabled={noiseAlertEnabled} />
          </Toggle>
          <RadioGroup
            aria-label="Noise alert sound"
            value={noiseAlertMode}
            onValueChange={(nextMode) => {
              onNoiseAlertModeChange(nextMode);
              if (!noiseAlertEnabled) {
                onNoiseAlertEnabledChange(true);
              }
              if (nextMode !== 'none') {
                onPreviewAlert?.(nextMode);
              }
            }}
            className={`bb-radio-group transition-opacity ${
              noiseAlertEnabled ? 'opacity-100' : 'opacity-45'
            }`}
          >
            {NOISE_ALERT_OPTIONS.map((opt) => (
              <Radio key={opt.value} value={opt.value} className="bb-radio-item">
                {opt.label}
              </Radio>
            ))}
          </RadioGroup>
        </section>
      </aside>
    </>
  );
}
