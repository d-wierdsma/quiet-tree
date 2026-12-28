import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/react/meter';
import { Button } from '@ui-sdk/react/button';
import { Mic, RotateCcw, Sparkles, TreePine } from 'lucide-react';
import { SoundEngine } from './audio/soundEngine';
import { TreeCanvas } from './tree/TreeCanvas';
import { SettingsSidebar } from './components/SettingsSidebar';
import { NoiseSimulator } from './components/NoiseSimulator';

export function App() {
  const soundEngineRef = useRef(null);
  if (!soundEngineRef.current) {
    soundEngineRef.current = new SoundEngine();
  }

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [micActive, setMicActive] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micError, setMicError] = useState('');
  const [sensitivity, setSensitivity] = useState(72);
  const [total, setTotal] = useState(65);
  const [themeId, setThemeId] = useState('oak');
  const [noiseAlertEnabled, setNoiseAlertEnabled] = useState(true);
  const [noiseAlertMode, setNoiseAlertMode] = useState('shush');

  // Interactive Noise Simulator state
  const [simPanelOpen, setSimPanelOpen] = useState(true);
  const [simEnabled, setSimEnabled] = useState(false);
  const [simLevel, setSimLevel] = useState(0);
  const [simBurstNonce, setSimBurstNonce] = useState(0);
  const [spaceNoiseActive, setSpaceNoiseActive] = useState(false);
  const [replantNonce, setReplantNonce] = useState(0);

  const [telemetry, setTelemetry] = useState({
    noiseLevel: 0,
    noiseThreshold: 0.48,
    isLoud: false,
    growth: 0.34,
    health: 1,
    status: 'growing',
    stageLabel: 'Sapling',
    treesGrown: 0,
    replantProgress: 0,
    showTooNoisy: false
  });

  useEffect(() => {
    const engine = soundEngineRef.current;
    return () => {
      engine?.destroy();
    };
  }, []);

  const handleToggleMic = useCallback(async () => {
    const engine = soundEngineRef.current;
    if (!engine) return;
    setMicError('');

    if (micActive) {
      engine.stopMicrophone();
      setMicActive(false);
      return;
    }

    setMicBusy(true);
    try {
      await engine.startMicrophone();
      setMicActive(true);
      setSimEnabled(false);
    } catch (err) {
      setMicActive(false);
      setMicError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Use the Noise Simulator below to test!'
          : err?.message || 'Could not access microphone.'
      );
    } finally {
      setMicBusy(false);
    }
  }, [micActive]);

  const handleSimEnabledChange = useCallback(
    (next) => {
      setSimEnabled(next);
      if (next && micActive) {
        soundEngineRef.current?.stopMicrophone();
        setMicActive(false);
      }
    },
    [micActive]
  );

  const handleClapBurst = useCallback(() => {
    setSimBurstNonce((n) => n + 1);
  }, []);

  const handlePreviewAlert = useCallback((mode) => {
    soundEngineRef.current?.triggerAlert(mode, true);
  }, []);

  const handleNoiseAlertEnabledChange = useCallback((enabled) => {
    setNoiseAlertEnabled(enabled);
    if (!enabled) {
      soundEngineRef.current?.stopActiveAlert();
    }
  }, []);

  const handleNoiseAlertModeChange = useCallback((mode) => {
    setNoiseAlertMode(mode);
    if (mode === 'none') {
      soundEngineRef.current?.stopActiveAlert();
    }
  }, []);

  const handleReplant = useCallback(() => {
    setReplantNonce((n) => n + 1);
  }, []);

  // Hold Spacebar anywhere on canvas for a quick noise burst
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        e.preventDefault();
        setSpaceNoiseActive(true);
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') {
        setSpaceNoiseActive(false);
      }
    };
    const onBlur = () => setSpaceNoiseActive(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const noisePercent = Math.round(telemetry.noiseLevel * 100);
  const thresholdPercent = Math.round(telemetry.noiseThreshold * 100);
  const growthPercent = Math.round(telemetry.growth * 100);
  const healthPercent = Math.round(telemetry.health * 100);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Fullscreen interactive tree canvas */}
      <TreeCanvas
        themeId={themeId}
        total={total}
        sensitivity={sensitivity}
        micActive={micActive}
        simEnabled={simEnabled}
        simLevel={simLevel}
        simBurstNonce={simBurstNonce}
        spaceNoiseActive={spaceNoiseActive}
        noiseAlertEnabled={noiseAlertEnabled}
        noiseAlertMode={noiseAlertMode}
        soundEngineRef={soundEngineRef}
        replantNonce={replantNonce}
        sidebarOpen={sidebarOpen}
        onTelemetry={setTelemetry}
      />

      {/* BouncyBalls-style left settings sidebar */}
      <SettingsSidebar
        open={sidebarOpen}
        onToggleOpen={() => setSidebarOpen((v) => !v)}
        micActive={micActive}
        micBusy={micBusy}
        noiseLevel={telemetry.noiseLevel}
        onToggleMic={handleToggleMic}
        sensitivity={sensitivity}
        onSensitivityChange={setSensitivity}
        total={total}
        onTotalChange={setTotal}
        themeId={themeId}
        onThemeChange={setThemeId}
        noiseAlertEnabled={noiseAlertEnabled}
        onNoiseAlertEnabledChange={handleNoiseAlertEnabledChange}
        noiseAlertMode={noiseAlertMode}
        onNoiseAlertModeChange={handleNoiseAlertModeChange}
        onPreviewAlert={handlePreviewAlert}
      />

      {/* Main HUD stage cleanly positioned to the right of the sidebar so nothing ever overlaps */}
      <div
        className={`pointer-events-none fixed inset-y-0 right-0 z-10 flex flex-col justify-between p-4 sm:p-5 transition-all duration-300 ${
          sidebarOpen ? 'left-[236px]' : 'left-0'
        }`}
      >
        {/* Top row: HUD card aligned right + alert banner below it */}
        <div className="flex flex-col items-end gap-2.5">
          <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl border border-white/15 bg-black/40 px-3.5 py-2 text-white shadow-xl backdrop-blur-md">
            <div className="flex flex-col items-end">
              <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-white/75 uppercase">
                <TreePine className="h-3.5 w-3.5 text-emerald-300" />
                <span>{telemetry.stageLabel}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-base font-semibold tabular-nums">{growthPercent}%</span>
                {telemetry.health < 0.99 && telemetry.status !== 'dead' && (
                  <span className="text-[11px] font-medium text-amber-300 tabular-nums">
                    Vitality {healthPercent}%
                  </span>
                )}
              </div>
            </div>

            <div className="h-7 w-px shrink-0 bg-white/15" />

            {/* Live sound level meter using @ui-sdk/react/meter */}
            <div className="flex w-[112px] shrink-0 flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-white/80">
                <span>
                  {telemetry.isLoud
                    ? 'Too loud!'
                    : micActive
                      ? 'Quiet'
                      : simEnabled
                        ? 'Sim quiet'
                        : 'Idle'}
                </span>
                <span className="tabular-nums">{noisePercent}%</span>
              </div>
              <Meter
                className="qt-meter"
                value={noisePercent}
                min={0}
                max={100}
                aria-label="Room noise level"
              >
                <div className="relative w-full">
                  <MeterTrack className="qt-meter-track">
                    <MeterIndicator
                      className={`qt-meter-indicator ${
                        telemetry.isLoud
                          ? 'bg-rose-400'
                          : noisePercent > thresholdPercent * 0.72
                            ? 'bg-amber-300'
                            : 'bg-emerald-400'
                      }`}
                    />
                  </MeterTrack>
                  <span
                    className="pointer-events-none absolute -top-0.5 h-3 w-[2px] rounded-full bg-white/85"
                    style={{ left: `${thresholdPercent}%` }}
                    title="Noise threshold"
                  />
                </div>
              </Meter>
            </div>

            <Button
              type="button"
              onClick={handleReplant}
              title="Plant a new seed"
              aria-label="Plant a new seed"
              className="qt-btn flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white/85 transition hover:bg-white/20 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>

          {telemetry.treesGrown > 0 && (
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-100 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              <span>
                {telemetry.treesGrown} {telemetry.treesGrown === 1 ? 'tree' : 'trees'} grown
              </span>
            </div>
          )}

          {/* Centered contextual status banner inside the visible canvas area */}
          <div className="mt-1 flex w-full justify-center">
            {telemetry.status === 'dead' ? (
              <div className="flex flex-col items-center gap-1 rounded-2xl border border-rose-300/30 bg-[#3a1215]/88 px-5 py-3 text-center text-white shadow-2xl backdrop-blur-md">
                <p className="text-sm font-semibold tracking-wide text-rose-100">
                  The tree withered from the noise
                </p>
                <p className="text-xs text-rose-200/85">
                  {micActive || simEnabled
                    ? telemetry.replantProgress > 0.05
                      ? `Quiet detected — planting a new seed (${Math.round(telemetry.replantProgress * 100)}%)`
                      : 'Keep quiet for a moment to sprout a new seed'
                    : 'Start the mic, turn on the simulator in Silence, or click Replant'}
                </p>
              </div>
            ) : telemetry.showTooNoisy ? (
              <div className="animate-pulse rounded-full border border-rose-200/40 bg-[#6e1c20]/90 px-5 py-1.5 text-xs font-semibold tracking-[0.14em] text-white uppercase shadow-xl backdrop-blur-md">
                Shhh — Too Noisy!
              </div>
            ) : telemetry.status === 'blooming' ? (
              <div className="flex items-center gap-2 rounded-full border border-emerald-200/35 bg-emerald-950/75 px-4 py-1.5 text-xs font-medium text-emerald-100 shadow-lg backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Full Bloom! Silence kept your tree thriving.</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Bottom area: error notice + Start Listening CTA + Noise Simulator dock */}
        <div className="flex flex-col items-center gap-2.5">
          {micError && (
            <div className="pointer-events-auto rounded-xl border border-rose-300/35 bg-[#4a1518]/92 px-4 py-2 text-center text-xs text-rose-100 shadow-xl backdrop-blur-md">
              {micError}
            </div>
          )}

          {!micActive && !simEnabled && (
            <div className="pointer-events-auto">
              <Button
                type="button"
                disabled={micBusy}
                onClick={handleToggleMic}
                className="qt-btn flex cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-[#5c191c]/92 px-5 py-2 text-sm font-medium text-white shadow-xl backdrop-blur-md transition hover:bg-[#722024] active:scale-95"
              >
                <Mic className="h-4 w-4" />
                <span>{micBusy ? 'Connecting mic…' : 'Start Listening'}</span>
              </Button>
            </div>
          )}

          <div className="pointer-events-auto flex w-full justify-center">
            <NoiseSimulator
              open={simPanelOpen}
              onToggleOpen={() => setSimPanelOpen((v) => !v)}
              enabled={simEnabled}
              onEnabledChange={handleSimEnabledChange}
              level={simLevel}
              onLevelChange={setSimLevel}
              onClapBurst={handleClapBurst}
              isLoud={telemetry.isLoud}
              effectiveNoisePercent={noisePercent}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
