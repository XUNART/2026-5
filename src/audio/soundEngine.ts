import type { FestiveThemeConfig } from '../three/festiveThemes';
import type { DrawPhase, PrizeTier } from '../types/lottery';

// 100% Procedural Web Audio API sound & upbeat BGM engine
class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private bgmEnabled = true;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private nextNoteTime = 0;
  private currentStep = 0;
  private bgmIntensity: DrawPhase = 'idle';
  private bgmScale: FestiveThemeConfig['audioScale'] = 'pentatonic';

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.58 : 0, this.ctx.currentTime, 0.05);
    }
  }

  public setBgmEnabled(enabled: boolean) {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgmLoop();
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
    } else if (this.enabled) {
      this.startBgm();
    }
  }

  public setBgmIntensity(phase: DrawPhase) {
    this.bgmIntensity = phase;
    if (this.bgmGain && this.ctx && this.bgmEnabled && this.enabled) {
      const target =
        phase === 'drawing' || phase === 'climax'
          ? 0.36
          : phase === 'charging'
          ? 0.32
          : phase === 'revealed'
          ? 0.22
          : 0.28;
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    }
  }

  public setBgmScale(scale: FestiveThemeConfig['audioScale']) {
    this.bgmScale = scale;
  }

  public unlockAndStartBgm() {
    if (!this.enabled || !this.bgmEnabled) return;
    this.startBgm();
  }

  private ensureContext(allowMutedSetup = false): AudioContext | null {
    if (!this.enabled && !allowMutedSetup) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? 0.58 : 0;
        this.masterGain.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = this.bgmEnabled ? 0.28 : 0;
        this.bgmGain.connect(this.masterGain);

        // Cache reusable white noise buffer for hats/claps/fireworks
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = Math.random() * 2 - 1;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // =========================================================================
  // Upbeat 124 BPM Festive Electronic-Pentatonic BGM Sequencer
  // =========================================================================
  public startBgm() {
    if (!this.bgmEnabled || !this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return;

    this.bgmGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.08);
    if (this.bgmPlaying) return;

    this.bgmPlaying = true;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmPlaying || !this.bgmEnabled) return;
      if (this.ctx.state === 'suspended') return;
      const lookahead = 0.12;
      while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
        this.scheduleBgmStep(this.currentStep, this.nextNoteTime);
        // 124 BPM -> 16th note = 0.12096s
        const tempoMult = this.bgmIntensity === 'drawing' ? 0.94 : 1.0;
        this.nextNoteTime += 0.121 * tempoMult;
        this.currentStep = (this.currentStep + 1) % 32;
      }
    }, 35);
  }

  private stopBgmLoop() {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleBgmStep(step: number, time: number) {
    if (!this.ctx || !this.bgmGain || !this.enabled || !this.bgmEnabled) return;
    const step16 = step % 16;
    const isHyper = this.bgmIntensity === 'charging' || this.bgmIntensity === 'drawing';
    const isDrawing = this.bgmIntensity === 'drawing';

    // 1. Punchy 4-on-the-floor Kick (steps 0, 4, 8, 12) + energetic syncopated kick on hyper
    if (step16 % 4 === 0 || (isDrawing && step16 === 14)) {
      this.triggerKick(time, step16 % 4 === 0 ? 0.42 : 0.25);
    }

    // 2. Crisp Festive Clap / Snare on beats 2 & 4 (steps 4, 12)
    if (step16 === 4 || step16 === 12) {
      this.triggerClap(time, isHyper ? 0.22 : 0.16);
    }

    // 3. Driving Hi-Hat Groove
    if (step16 % 4 === 2) {
      this.triggerHiHat(time, 0.11, true);
    } else if (isHyper || step16 % 2 === 0) {
      this.triggerHiHat(time, step16 % 2 === 1 ? 0.055 : 0.035, false);
    }

    // 4. Bouncy Octave Synth Bassline
    const bassPattern = [0, -1, 0, 1, -1, -1, 2, -1, 3, -1, 3, 2, -1, 1, 2, -1];
    const bassIdx = bassPattern[step16];
    if (bassIdx >= 0) {
      const rootFreqs = [65.41, 73.42, 82.41, 98.0]; // C2, D2, E2, G2
      const octaveUp = step >= 16 && step16 % 4 === 2 ? 2 : 1;
      const freq = rootFreqs[bassIdx % rootFreqs.length] * octaveUp;
      this.triggerBass(time, freq, isHyper ? 0.22 : 0.17);
    }

    // 5. Joyful Festive Hook Melody (uses theme scale!)
    const melodyIdle = [0, -1, 2, -1, 4, -1, 3, 2, 1, -1, 2, -1, 4, 5, 3, -1];
    const melodyHyper = [0, 2, 4, 2, 5, 4, 3, 2, 1, 3, 4, 5, 4, 3, 5, 4];
    const pattern = isHyper ? melodyHyper : melodyIdle;
    const noteIdx = pattern[step16];

    if (noteIdx >= 0) {
      const scaleNotes = this.getScaleFreqs(this.bgmScale);
      const barShift = step >= 16 ? 1 : 0;
      const freq = scaleNotes[(noteIdx + barShift) % scaleNotes.length] * (isDrawing ? 2 : 1);
      this.triggerPluck(time, freq, isHyper ? 0.14 : 0.11);
    }
  }

  private triggerKick(time: number, vol: number) {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  private triggerClap(time: number, vol: number) {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1550, time);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.14);
  }

  private triggerHiHat(time: number, vol: number, open: boolean) {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, time);

    const dur = open ? 0.085 : 0.032;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private triggerBass(time: number, freq: number, vol: number) {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + 0.13);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private triggerPluck(time: number, freq: number, vol: number) {
    if (!this.ctx || !this.bgmGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  // =========================================================================
  // Ritual & UI Sound Effects
  // =========================================================================
  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playSpinTick(progress: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 420 + progress * 540;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.03);
    gain.gain.setValueAtTime(0.11 + progress * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playChargeSwell(durationSec: number, scale: FestiveThemeConfig['audioScale']) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(65, now);
    subOsc.frequency.exponentialRampToValueAtTime(130, now + durationSec);
    subGain.gain.setValueAtTime(0.01, now);
    subGain.gain.linearRampToValueAtTime(0.24, now + durationSec * 0.85);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.1);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + durationSec + 0.15);

    const notes = this.getScaleFreqs(scale);
    const stepCount = 8;
    for (let i = 0; i < stepCount; i++) {
      const t = now + (i / stepCount) * durationSec * 0.92;
      const freq = notes[i % notes.length] * (i >= notes.length ? 2 : 1);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    }
  }

  public playFireworkBurst(delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const start = ctx.currentTime + delay;

    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(140, start);
    boomOsc.frequency.exponentialRampToValueAtTime(34, start + 0.32);
    boomGain.gain.setValueAtTime(0.32, start);
    boomGain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
    boomOsc.connect(boomGain);
    boomGain.connect(this.masterGain);
    boomOsc.start(start);
    boomOsc.stop(start + 0.4);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, start);
      filter.frequency.exponentialRampToValueAtTime(600, start + 0.42);
      filter.Q.value = 0.8;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.28, start);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      noise.start(start);
      noise.stop(start + 0.46);
    }
  }

  public playVictoryFanfare(scale: FestiveThemeConfig['audioScale'], tier: PrizeTier) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    this.playFireworkBurst(0);
    if (tier === 'grand' || tier === 'first') {
      this.playFireworkBurst(0.28);
      this.playFireworkBurst(0.62);
    }

    const chord = this.getFanfareChord(scale);
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.065;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(tier === 'grand' ? 0.18 : 0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 1.45);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.masterGain!);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 1.5);
      osc2.stop(start + 1.5);
    });
  }

  private getScaleFreqs(scale: FestiveThemeConfig['audioScale']): number[] {
    switch (scale) {
      case 'pentatonic':
        return [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      case 'major9':
        return [261.63, 329.63, 392.0, 493.88, 587.33, 659.25];
      case 'celesta':
        return [329.63, 392.0, 440.0, 523.25, 659.25, 783.99];
      case 'lydian':
        return [261.63, 293.66, 329.63, 369.99, 392.0, 493.88];
    }
  }

  private getFanfareChord(scale: FestiveThemeConfig['audioScale']): number[] {
    switch (scale) {
      case 'pentatonic':
        return [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      case 'major9':
        return [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5];
      case 'celesta':
        return [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66];
      case 'lydian':
        return [261.63, 329.63, 392.0, 493.88, 739.99, 987.77, 1046.5];
    }
  }
}

export const soundEngine = new ProceduralSoundEngine();
