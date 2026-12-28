const ALERT_SAMPLE_URLS = {
  beep: '/sounds/beep.mp3',
  shush: '/sounds/shush.m4a'
};

export class SoundEngine {
  constructor() {
    this.audioCtx = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.timeData = null;
    this.freqData = null;
    this.isListening = false;
    this.smoothedLevel = 0;

    // Preload real audio samples (no Web Audio synths)
    this.samples = {};
    this.activeAlertAudio = null;
    this.cooldownUntil = 0;

    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      for (const [key, url] of Object.entries(ALERT_SAMPLE_URLS)) {
        const audio = new Audio(url);
        audio.preload = 'auto';
        audio.volume = key === 'shush' ? 0.92 : 0.72;
        audio.addEventListener('ended', () => {
          if (this.activeAlertAudio === audio) {
            this.activeAlertAudio = null;
            this.cooldownUntil = performance.now() + 1400;
          }
        });
        this.samples[key] = audio;
      }
    }
  }

  ensureContext() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  async startMicrophone() {
    if (this.isListening) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    const ctx = this.ensureContext();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.65;
    source.connect(analyser);

    this.stream = stream;
    this.source = source;
    this.analyser = analyser;
    this.timeData = new Uint8Array(analyser.fftSize);
    this.freqData = new Uint8Array(analyser.frequencyBinCount);
    this.isListening = true;
    this.smoothedLevel = 0;
  }

  stopMicrophone() {
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.analyser = null;
    this.isListening = false;
    this.smoothedLevel = 0;
  }

  /**
   * Returns a normalized loudness value in [0, 1] adjusted by sensitivity (0..100).
   */
  sampleLevel(sensitivity = 65) {
    if (!this.isListening || !this.analyser || !this.timeData || !this.freqData) {
      this.smoothedLevel *= 0.88;
      return this.smoothedLevel;
    }

    this.analyser.getByteTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);

    // 1) Time-domain RMS
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const normalized = (this.timeData[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);

    // 2) Voice/clap frequency band energy (~180Hz - 4000Hz)
    const sampleRate = this.audioCtx?.sampleRate || 48000;
    const binHz = sampleRate / this.analyser.fftSize;
    const minBin = Math.max(1, Math.floor(180 / binHz));
    const maxBin = Math.min(this.freqData.length - 1, Math.ceil(4000 / binHz));
    let voiceSum = 0;
    for (let i = minBin; i <= maxBin; i++) {
      voiceSum += this.freqData[i] / 255;
    }
    const voiceAvg = voiceSum / Math.max(1, maxBin - minBin + 1);

    const rawEnergy = rms * 1.9 + voiceAvg * 0.65;

    const sensNorm = Math.max(0, Math.min(100, sensitivity)) / 100;
    const gain = 0.35 + Math.pow(sensNorm, 1.85) * 8.2;
    const target = Math.max(0, Math.min(1, rawEnergy * gain));

    const alpha = target > this.smoothedLevel ? 0.38 : 0.14;
    this.smoothedLevel += (target - this.smoothedLevel) * alpha;
    return this.smoothedLevel;
  }

  stopActiveAlert() {
    if (this.activeAlertAudio) {
      try {
        this.activeAlertAudio.pause();
        this.activeAlertAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeAlertAudio = null;
    }
  }

  /**
   * Plays a real recorded audio sample ('beep' or 'shush') without overlapping itself.
   */
  triggerAlert(mode, force = false) {
    if (mode === 'none') return false;
    const sample = this.samples[mode];
    if (!sample) return false;

    const now = performance.now();
    if (!force) {
      // Never interrupt a sample that is still playing, and respect post-playback cooldown
      if (this.activeAlertAudio && !this.activeAlertAudio.paused && !this.activeAlertAudio.ended) {
        return false;
      }
      if (now < this.cooldownUntil) {
        return false;
      }
    } else {
      this.stopActiveAlert();
    }

    try {
      sample.currentTime = 0;
      this.activeAlertAudio = sample;
      const playPromise = sample.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (this.activeAlertAudio === sample) {
            this.activeAlertAudio = null;
          }
        });
      }
      return true;
    } catch {
      this.activeAlertAudio = null;
      return false;
    }
  }

  destroy() {
    this.stopActiveAlert();
    this.stopMicrophone();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
