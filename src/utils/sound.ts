import type { AmbientSoundId, RingtonePresetId, RingtoneSetting } from '../types/study';

let sharedAudioCtx: AudioContext | null = null;
let activeAmbientNodes: { stop: () => void } | null = null;
let activeCustomRingtoneAudio: HTMLAudioElement | null = null;

export const RINGTONE_PRESETS: { id: Exclude<RingtonePresetId, 'custom'>; label: string }[] = [
  { id: 'classic', label: 'Classic Chime' },
  { id: 'crystal', label: 'Crystal Bell' },
  { id: 'pulse', label: 'Digital Pulse' },
  { id: 'harp', label: 'Gentle Harp' },
  { id: 'gong', label: 'Zen Gong' },
];

export function stopCustomRingtonePreview(): void {
  if (activeCustomRingtoneAudio) {
    try {
      activeCustomRingtoneAudio.pause();
      activeCustomRingtoneAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeCustomRingtoneAudio = null;
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

export function triggerHaptic(pattern: number | number[] = 25, enabled = true): void {
  if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore on unsupported desktop browsers
  }
}

function playSynthRingtonePreset(
  preset: Exclude<RingtonePresetId, 'custom'>,
  fallbackKind: 'alarm' | 'pomodoro'
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playNote = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    peakGain = 0.16
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (preset === 'crystal') {
    playNote(880, 0, 0.25, 'sine', 0.14);
    playNote(1318.5, 0.14, 0.28, 'sine', 0.14);
    playNote(1760, 0.28, 0.45, 'sine', 0.12);
  } else if (preset === 'pulse') {
    playNote(920, 0, 0.12, 'square', 0.09);
    playNote(920, 0.18, 0.12, 'square', 0.09);
    playNote(1180, 0.36, 0.22, 'square', 0.1);
  } else if (preset === 'harp') {
    playNote(440, 0, 0.28, 'triangle', 0.14);
    playNote(554.37, 0.11, 0.28, 'triangle', 0.14);
    playNote(659.25, 0.22, 0.3, 'triangle', 0.15);
    playNote(880, 0.33, 0.48, 'triangle', 0.16);
  } else if (preset === 'gong') {
    playNote(196, 0, 0.95, 'sine', 0.2);
    playNote(293.66, 0.03, 0.75, 'triangle', 0.08);
  } else if (fallbackKind === 'pomodoro') {
    playNote(523.25, 0, 0.2, 'sine', 0.14);
    playNote(659.25, 0.15, 0.22, 'sine', 0.14);
    playNote(783.99, 0.3, 0.35, 'sine', 0.16);
  } else {
    playNote(784, 0, 0.18, 'triangle', 0.18);
    playNote(1046.5, 0.18, 0.22, 'triangle', 0.18);
    playNote(784, 0.45, 0.18, 'triangle', 0.18);
    playNote(1046.5, 0.63, 0.25, 'triangle', 0.18);
  }
}

export function playTone(
  kind: 'check' | 'alarm' | 'pomodoro' | 'ping' | 'milestone',
  soundEnabled = true,
  hapticsEnabled = true,
  ringtone?: RingtoneSetting
): void {
  if (kind === 'check') {
    triggerHaptic(18, hapticsEnabled);
  } else if (kind === 'alarm') {
    triggerHaptic([140, 80, 140], hapticsEnabled);
  } else if (kind === 'milestone') {
    triggerHaptic([60, 40, 80, 40, 120], hapticsEnabled);
  } else {
    triggerHaptic([40, 30, 40], hapticsEnabled);
  }

  if (!soundEnabled) return;

  if ((kind === 'alarm' || kind === 'pomodoro') && ringtone) {
    stopCustomRingtonePreview();
    if (ringtone.preset === 'custom' && ringtone.customAudioDataUrl) {
      try {
        const audio = new Audio(ringtone.customAudioDataUrl);
        audio.volume = 0.85;
        activeCustomRingtoneAudio = audio;
        audio.play().catch(() => {
          playSynthRingtonePreset('classic', kind);
        });
        return;
      } catch {
        // Fallback to synth preset below
      }
    } else if (ringtone.preset !== 'custom') {
      playSynthRingtonePreset(ringtone.preset, kind);
      return;
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playNote = (freq: number, startOffset: number, duration: number, type: OscillatorType = 'sine', peakGain = 0.14) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (kind === 'check') {
    playNote(587.33, 0, 0.11, 'sine', 0.11);
    playNote(880, 0.07, 0.16, 'sine', 0.12);
  } else if (kind === 'alarm') {
    playSynthRingtonePreset('classic', 'alarm');
  } else if (kind === 'pomodoro') {
    playSynthRingtonePreset('classic', 'pomodoro');
  } else if (kind === 'ping') {
    playNote(659.25, 0, 0.12, 'sine', 0.12);
    playNote(987.77, 0.1, 0.2, 'sine', 0.12);
  } else if (kind === 'milestone') {
    playNote(523.25, 0, 0.18, 'triangle', 0.15);
    playNote(659.25, 0.12, 0.18, 'triangle', 0.15);
    playNote(783.99, 0.24, 0.2, 'triangle', 0.15);
    playNote(1046.5, 0.36, 0.4, 'triangle', 0.18);
  }
}

export function setAmbientSoundscape(kind: AmbientSoundId, soundEnabled = true): void {
  if (activeAmbientNodes) {
    activeAmbientNodes.stop();
    activeAmbientNodes = null;
  }
  if (!soundEnabled || kind === 'off') return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(kind === 'drone' ? 0.04 : 0.07, ctx.currentTime + 0.5);
  master.connect(ctx.destination);

  if (kind === 'drone') {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(110, ctx.currentTime);
    osc2.frequency.setValueAtTime(164.81, ctx.currentTime);
    osc1.connect(master);
    osc2.connect(master);
    osc1.start();
    osc2.start();
    activeAmbientNodes = {
      stop: () => {
        try {
          osc1.stop();
          osc2.stop();
          master.disconnect();
        } catch {
          // ignore
        }
      },
    };
    return;
  }

  // Zero-byte procedural rain / brown noise generator
  const bufferSize = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'brown') {
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.2;
    } else {
      data[i] = white * 0.45;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = kind === 'rain' ? 'bandpass' : 'lowpass';
  filter.frequency.setValueAtTime(kind === 'rain' ? 1100 : 280, ctx.currentTime);
  if (kind === 'rain') filter.Q.setValueAtTime(0.7, ctx.currentTime);

  src.connect(filter);
  filter.connect(master);
  src.start();

  activeAmbientNodes = {
    stop: () => {
      try {
        src.stop();
        filter.disconnect();
        master.disconnect();
      } catch {
        // ignore
      }
    },
  };
}
