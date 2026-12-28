import React from 'react';
import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack
} from '@ui-sdk/react/slider';
import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import { Button } from '@ui-sdk/react/button';
import { AudioWaveform, ChevronDown, ChevronUp, VolumeX, Zap } from 'lucide-react';

const PRESETS = [
  { id: 'silence', label: 'Silence', level: 0 },
  { id: 'whisper', label: 'Whisper', level: 22 },
  { id: 'loud', label: 'Loud', level: 70 },
  { id: 'chaos', label: 'Chaos', level: 96 }
];

export function NoiseSimulator({
  open,
  onToggleOpen,
  enabled,
  onEnabledChange,
  level,
  onLevelChange,
  onClapBurst,
  isLoud,
  effectiveNoisePercent
}) {
  if (!open) {
    return (
      <Button
        type="button"
        onClick={onToggleOpen}
        className="qt-btn flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-black/45 px-4 py-2 text-xs font-medium text-white/90 shadow-xl backdrop-blur-md transition hover:bg-black/60"
      >
        <AudioWaveform className="h-3.5 w-3.5 text-emerald-300" />
        <span>Noise Simulator {enabled ? `(${effectiveNoisePercent}%)` : ''}</span>
        <ChevronUp className="h-3.5 w-3.5 text-white/60" />
      </Button>
    );
  }

  return (
    <div className="w-full max-w-[440px] rounded-2xl border border-white/15 bg-slate-950/75 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
      {/* Top row: title, on/off switch, status pill, minimize */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AudioWaveform className={`h-4 w-4 ${enabled ? (isLoud ? 'text-rose-400' : 'text-emerald-400') : 'text-white/50'}`} />
          <span className="text-xs font-semibold tracking-wider text-white/90 uppercase">
            Noise Simulator
          </span>
          <Switch
            aria-label="Enable noise simulator"
            checked={enabled}
            onCheckedChange={onEnabledChange}
            className="sim-switch cursor-pointer"
          >
            <SwitchThumb className="sim-switch-thumb" />
          </Switch>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
              !enabled
                ? 'bg-white/10 text-white/60'
                : isLoud
                  ? 'bg-rose-500/25 text-rose-200'
                  : 'bg-emerald-500/20 text-emerald-200'
            }`}
          >
            {!enabled ? 'Paused' : isLoud ? `Loud · ${effectiveNoisePercent}%` : `Quiet · ${effectiveNoisePercent}%`}
          </span>
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label="Minimize noise simulator"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Continuous noise level slider */}
      <div className="mt-2.5 flex items-center gap-3">
        <VolumeX className="h-3.5 w-3.5 shrink-0 text-white/50" />
        <Slider
          className="sim-slider"
          min={0}
          max={100}
          step={1}
          value={level}
          onValueChange={(val) => {
            const next = Array.isArray(val) ? val[0] : val;
            if (!enabled) onEnabledChange(true);
            onLevelChange(next);
          }}
        >
          <SliderControl className="sim-slider-control">
            <SliderTrack className="sim-slider-track">
              <SliderIndicator
                className={`sim-slider-indicator ${
                  isLoud ? 'bg-rose-400' : level > 35 ? 'bg-amber-300' : 'bg-emerald-400'
                }`}
              />
              <SliderThumb className="sim-slider-thumb" aria-label="Simulated room noise level" />
            </SliderTrack>
          </SliderControl>
        </Slider>
        <span className="w-9 shrink-0 text-right text-xs font-medium text-white/75 tabular-nums">
          {level}%
        </span>
      </div>

      {/* Quick preset buttons + Clap burst */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((preset) => {
            const active = enabled && Math.abs(level - preset.level) <= 3;
            return (
              <Button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (!enabled) onEnabledChange(true);
                  onLevelChange(preset.level);
                }}
                className={`qt-btn cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? preset.level >= 50
                      ? 'border-rose-400/60 bg-rose-500/30 text-rose-100'
                      : 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100'
                    : 'border-white/15 bg-white/8 text-white/80 hover:bg-white/16 hover:text-white'
                }`}
              >
                {preset.label}
              </Button>
            );
          })}
        </div>

        <Button
          type="button"
          onClick={onClapBurst}
          className="qt-btn flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-500/20 px-2.5 py-1 text-xs font-medium text-amber-100 transition hover:bg-amber-500/35 active:scale-95"
        >
          <Zap className="h-3 w-3" />
          <span>Clap!</span>
        </Button>
      </div>
    </div>
  );
}
