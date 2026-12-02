export type SoundMode = 'vocals-only' | 'balanced' | 'full' | 'karaoke';

export type ReverbSpace =
  | 'studio-room'
  | 'concert-hall'
  | 'cathedral'
  | 'warm-plate'
  | 'dreamy-space';

export type ExportFormat = 'mp3' | 'wav' | 'ogg' | 'm4a' | 'webm';

export type ExportQuality = 'standard' | 'high' | 'studio';

export interface AudioSettings {
  // Voice & Background Music Balance
  soundMode: SoundMode;
  musicRemoval: number; // 0 to 100 (%) - how much background music is removed
  bleedCleanup: number; // 0 to 100 (%) - removes stubborn quiet background bleed & gaps
  voiceVolumeDb: number; // -12 to +12 dB
  pitchSemitones: number; // -6 to +6 semitones
  playbackSpeed: number; // 0.75 to 1.25

  // Easy Voice Tone Shaping
  voiceWarmthDb: number; // -8 to +8 dB (Low shelf 220Hz)
  voiceClarityDb: number; // -8 to +8 dB (Presence peaking 2.8kHz)
  voiceAirDb: number; // -8 to +8 dB (High shelf 7.5kHz)
  smoothLoudness: number; // 0 to 100 (%) compressor intensity

  // Optional Fine-Tune Voice Focus Range
  lowCutHz: number; // 40 to 350 Hz
  highCutHz: number; // 5000 to 18000 Hz

  // Reverb & Space
  spaceStyle: ReverbSpace;
  reverbAmount: number; // 0 to 100 (%)
  echoLengthSec: number; // 0.4 to 8.0 seconds
  softenEchoHz: number; // 1800 to 16000 Hz (damping)
  delayBeforeEchoMs: number; // 0 to 120 ms (pre-delay)
  stereoWidth: number; // 0 to 150 (%)

  // Final Output
  outputVolumeDb: number; // -12 to +6 dB
}

export interface TrackInfo {
  name: string;
  duration: number;
  sampleRate: number;
  channels: number;
  isSample?: boolean;
}

export interface QuickMoodPreset {
  id: string;
  label: string;
  description: string;
  settings: Partial<AudioSettings>;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  soundMode: 'balanced',
  musicRemoval: 72,
  bleedCleanup: 45,
  voiceVolumeDb: 1.5,
  pitchSemitones: 0,
  playbackSpeed: 1,

  voiceWarmthDb: 0.5,
  voiceClarityDb: 2,
  voiceAirDb: 1,
  smoothLoudness: 35,

  lowCutHz: 120,
  highCutHz: 13500,

  spaceStyle: 'concert-hall',
  reverbAmount: 32,
  echoLengthSec: 2.4,
  softenEchoHz: 6800,
  delayBeforeEchoMs: 22,
  stereoWidth: 110,

  outputVolumeDb: 0,
};

export const QUICK_MOOD_PRESETS: QuickMoodPreset[] = [
  {
    id: 'clear-vocals',
    label: 'Clear Vocals Only',
    description: 'Removes background music aggressively so only the singer stands out.',
    settings: {
      soundMode: 'vocals-only',
      musicRemoval: 100,
      bleedCleanup: 72,
      voiceVolumeDb: 3,
      pitchSemitones: 0,
      playbackSpeed: 1,
      voiceWarmthDb: 0.5,
      voiceClarityDb: 3.5,
      voiceAirDb: 1.5,
      smoothLoudness: 45,
      lowCutHz: 145,
      highCutHz: 9200,
      spaceStyle: 'studio-room',
      reverbAmount: 16,
      echoLengthSec: 1.1,
      softenEchoHz: 7500,
      delayBeforeEchoMs: 14,
      stereoWidth: 95,
    },
  },
  {
    id: 'dreamy-reverb',
    label: 'Dreamy Slowed + Reverb',
    description: 'Slows the song down gently with spacious concert-hall reverb.',
    settings: {
      soundMode: 'full',
      musicRemoval: 20,
      bleedCleanup: 0,
      voiceVolumeDb: 1,
      pitchSemitones: 0,
      playbackSpeed: 0.85,
      voiceWarmthDb: 2.5,
      voiceClarityDb: 1,
      voiceAirDb: 0.5,
      smoothLoudness: 30,
      lowCutHz: 70,
      highCutHz: 15000,
      spaceStyle: 'dreamy-space',
      reverbAmount: 58,
      echoLengthSec: 4.5,
      softenEchoHz: 4200,
      delayBeforeEchoMs: 36,
      stereoWidth: 130,
    },
  },
  {
    id: 'cathedral-voice',
    label: 'Cathedral Echo',
    description: 'Strips backing instruments and wraps the singer in a grand cathedral.',
    settings: {
      soundMode: 'vocals-only',
      musicRemoval: 96,
      bleedCleanup: 65,
      voiceVolumeDb: 2.5,
      pitchSemitones: 0,
      playbackSpeed: 1,
      voiceWarmthDb: 1.0,
      voiceClarityDb: 2.5,
      voiceAirDb: 2,
      smoothLoudness: 50,
      lowCutHz: 135,
      highCutHz: 10500,
      spaceStyle: 'cathedral',
      reverbAmount: 52,
      echoLengthSec: 5.2,
      softenEchoHz: 5200,
      delayBeforeEchoMs: 42,
      stereoWidth: 135,
    },
  },
  {
    id: 'karaoke',
    label: 'Music Only (Karaoke)',
    description: 'Reduces the centered singer voice while keeping the background music.',
    settings: {
      soundMode: 'karaoke',
      musicRemoval: 90,
      bleedCleanup: 40,
      voiceVolumeDb: 0,
      pitchSemitones: 0,
      playbackSpeed: 1,
      voiceWarmthDb: 1,
      voiceClarityDb: 0,
      voiceAirDb: 0.5,
      smoothLoudness: 20,
      lowCutHz: 40,
      highCutHz: 18000,
      spaceStyle: 'studio-room',
      reverbAmount: 14,
      echoLengthSec: 1.2,
      softenEchoHz: 8500,
      delayBeforeEchoMs: 12,
      stereoWidth: 115,
    },
  },
];

export const REVERB_SPACE_META: Record<
  ReverbSpace,
  { label: string; hint: string; defaultLength: number; defaultSoftenHz: number; defaultDelayMs: number }
> = {
  'studio-room': {
    label: 'Small Studio',
    hint: 'Tight, natural indoor vocal presence',
    defaultLength: 1.0,
    defaultSoftenHz: 8500,
    defaultDelayMs: 10,
  },
  'concert-hall': {
    label: 'Concert Hall',
    hint: 'Balanced, wide stage atmosphere',
    defaultLength: 2.4,
    defaultSoftenHz: 6800,
    defaultDelayMs: 22,
  },
  cathedral: {
    label: 'Cathedral',
    hint: 'Deep, soaring echo tail',
    defaultLength: 5.2,
    defaultSoftenHz: 5000,
    defaultDelayMs: 42,
  },
  'warm-plate': {
    label: 'Warm Plate',
    hint: 'Smooth vintage studio shimmer',
    defaultLength: 1.9,
    defaultSoftenHz: 5600,
    defaultDelayMs: 15,
  },
  'dreamy-space': {
    label: 'Dreamy Space',
    hint: 'Lush, atmospheric slowed-reverb feel',
    defaultLength: 4.5,
    defaultSoftenHz: 4200,
    defaultDelayMs: 36,
  },
};
