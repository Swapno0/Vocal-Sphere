import { AudioSettings, TrackInfo } from '../types/audio';
import { generateImpulseResponse } from './impulseResponse';
import { processOfflineVocalAndPitch, generateSampleSongBuffer } from './dspKernels';
import { VOCAL_WORKLET_CODE } from './workletCode';

export interface MeterLevels {
  leftDb: number;
  rightDb: number;
  spectrum: Uint8Array;
}

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/**
 * Generates an array of normalized peak amplitudes [0..1] for fast canvas waveform drawing.
 */
export function extractWaveformPeaks(buffer: AudioBuffer, targetBars = 360): Float32Array {
  const peaks = new Float32Array(targetBars);
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const total = buffer.length;
  const step = Math.max(1, Math.floor(total / targetBars));

  for (let i = 0; i < targetBars; i++) {
    const start = i * step;
    const end = Math.min(total, start + step);
    let maxAmp = 0;
    // Stride inside large chunks so decoding huge songs stays instant
    const stride = Math.max(1, Math.floor((end - start) / 64));
    for (let j = start; j < end; j += stride) {
      const amp = Math.max(Math.abs(left[j]), Math.abs(right[j]));
      if (amp > maxAmp) maxAmp = amp;
    }
    peaks[i] = maxAmp;
  }
  return peaks;
}

export class AudioStudioEngine {
  private ctx: AudioContext | null = null;
  private workletLoaded = false;
  private sourceBuffer: AudioBuffer | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;

  // DSP nodes
  private vocalWorklet: AudioWorkletNode | null = null;
  private bypassGain: GainNode | null = null;
  private processedGain: GainNode | null = null;

  private lowCutFilter: BiquadFilterNode | null = null;
  private highCutFilter: BiquadFilterNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private clarityFilter: BiquadFilterNode | null = null;
  private airFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private dryReverbGain: GainNode | null = null;
  private wetReverbGain: GainNode | null = null;
  private preDelayNode: DelayNode | null = null;
  private convolverNode: ConvolverNode | null = null;
  private dampingFilter: BiquadFilterNode | null = null;

  // Stereo width matrix nodes for reverb wet signal
  private widthSplitter: ChannelSplitterNode | null = null;
  private widthMerger: ChannelMergerNode | null = null;
  private widthMidL: GainNode | null = null;
  private widthMidR: GainNode | null = null;
  private widthSideGainL: GainNode | null = null;
  private widthSideGainR: GainNode | null = null;

  private outputGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;

  private masterAnalyser: AnalyserNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;
  private meterTmpL = new Float32Array(1024);
  private meterTmpR = new Float32Array(1024);
  private spectrumData = new Uint8Array(64);

  // Playback state
  private isPlaying = false;
  private anchorTrackTime = 0;
  private anchorCtxTime = 0;
  private currentSpeed = 1;
  private loopEnabled = false;
  private loopStart = 0;
  private loopEnd = 0;
  private onEndedCallback: (() => void) | null = null;

  // Impulse caching to avoid rebuilding IR unnecessarily
  private lastIrKey = '';

  private async ensureContext(settings: AudioSettings, compareOriginal: boolean): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (!this.workletLoaded) {
      const blob = new Blob([VOCAL_WORKLET_CODE], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      try {
        await this.ctx.audioWorklet.addModule(url);
        this.workletLoaded = true;
      } finally {
        URL.revokeObjectURL(url);
      }
      this.buildGraph(settings, compareOriginal);
    }
    return this.ctx;
  }

  private buildGraph(settings: AudioSettings, compareOriginal: boolean): void {
    const ctx = this.ctx!;

    this.vocalWorklet = new AudioWorkletNode(ctx, 'vocal-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });

    this.bypassGain = ctx.createGain();
    this.processedGain = ctx.createGain();

    this.lowCutFilter = ctx.createBiquadFilter();
    this.lowCutFilter.type = 'highpass';
    this.lowCutFilter.Q.value = 0.707;

    this.highCutFilter = ctx.createBiquadFilter();
    this.highCutFilter.type = 'lowpass';
    this.highCutFilter.Q.value = 0.707;

    this.warmthFilter = ctx.createBiquadFilter();
    this.warmthFilter.type = 'lowshelf';
    this.warmthFilter.frequency.value = 220;

    this.clarityFilter = ctx.createBiquadFilter();
    this.clarityFilter.type = 'peaking';
    this.clarityFilter.frequency.value = 2800;
    this.clarityFilter.Q.value = 1.05;

    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = 'highshelf';
    this.airFilter.frequency.value = 7500;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.attack.value = 0.012;
    this.compressor.release.value = 0.16;
    this.compressor.knee.value = 12;

    this.dryReverbGain = ctx.createGain();
    this.wetReverbGain = ctx.createGain();
    this.preDelayNode = ctx.createDelay(0.25);
    this.convolverNode = ctx.createConvolver();
    this.dampingFilter = ctx.createBiquadFilter();
    this.dampingFilter.type = 'lowpass';
    this.dampingFilter.Q.value = 0.707;

    // Stereo width Mid/Side matrix on wet reverb tail
    this.widthSplitter = ctx.createChannelSplitter(2);
    this.widthMerger = ctx.createChannelMerger(2);
    this.widthMidL = ctx.createGain();
    this.widthMidR = ctx.createGain();
    this.widthSideGainL = ctx.createGain();
    this.widthSideGainR = ctx.createGain();

    // L_out = 0.5*(1+w)*L + 0.5*(1-w)*R
    // R_out = 0.5*(1-w)*L + 0.5*(1+w)*R
    this.widthSplitter.connect(this.widthMidL, 0);
    this.widthSplitter.connect(this.widthSideGainL, 1);
    this.widthMidL.connect(this.widthMerger, 0, 0);
    this.widthSideGainL.connect(this.widthMerger, 0, 0);

    this.widthSplitter.connect(this.widthSideGainR, 0);
    this.widthSplitter.connect(this.widthMidR, 1);
    this.widthSideGainR.connect(this.widthMerger, 0, 1);
    this.widthMidR.connect(this.widthMerger, 0, 1);

    this.outputGain = ctx.createGain();
    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -1.2;
    this.masterLimiter.knee.value = 2;
    this.masterLimiter.ratio.value = 12;
    this.masterLimiter.attack.value = 0.002;
    this.masterLimiter.release.value = 0.08;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 128;
    this.masterAnalyser.smoothingTimeConstant = 0.78;

    const meterSplit = ctx.createChannelSplitter(2);
    this.leftAnalyser = ctx.createAnalyser();
    this.leftAnalyser.fftSize = 1024;
    this.rightAnalyser = ctx.createAnalyser();
    this.rightAnalyser.fftSize = 1024;

    // Connect processed chain
    this.vocalWorklet.connect(this.lowCutFilter);
    this.lowCutFilter.connect(this.highCutFilter);
    this.highCutFilter.connect(this.warmthFilter);
    this.warmthFilter.connect(this.clarityFilter);
    this.clarityFilter.connect(this.airFilter);
    this.airFilter.connect(this.compressor);

    // Dry & Reverb parallel split
    this.compressor.connect(this.dryReverbGain);
    this.dryReverbGain.connect(this.outputGain);

    this.compressor.connect(this.preDelayNode);
    this.preDelayNode.connect(this.convolverNode);
    this.convolverNode.connect(this.dampingFilter);
    this.dampingFilter.connect(this.widthSplitter);
    this.widthMerger.connect(this.wetReverbGain);
    this.wetReverbGain.connect(this.outputGain);

    this.outputGain.connect(this.masterLimiter);
    this.masterLimiter.connect(this.processedGain);

    // Final output + meters
    this.processedGain.connect(this.masterAnalyser);
    this.bypassGain.connect(this.masterAnalyser);

    this.masterAnalyser.connect(meterSplit);
    meterSplit.connect(this.leftAnalyser, 0);
    meterSplit.connect(this.rightAnalyser, 1);

    this.masterAnalyser.connect(ctx.destination);

    this.updateSettings(settings, compareOriginal, true);
  }

  public async decodeAudioFile(file: File): Promise<{ buffer: AudioBuffer; info: TrackInfo; peaks: Float32Array }> {
    const tempCtx = this.ctx ?? new AudioContext();
    if (!this.ctx) this.ctx = tempCtx;

    const arrayBuffer = await file.arrayBuffer();
    const decoded = await tempCtx.decodeAudioData(arrayBuffer);

    this.stop();
    this.sourceBuffer = decoded;
    this.anchorTrackTime = 0;
    this.loopStart = 0;
    this.loopEnd = decoded.duration;

    return {
      buffer: decoded,
      info: {
        name: file.name,
        duration: decoded.duration,
        sampleRate: decoded.sampleRate,
        channels: decoded.numberOfChannels,
        isSample: false,
      },
      peaks: extractWaveformPeaks(decoded),
    };
  }

  public async loadSampleSong(): Promise<{ buffer: AudioBuffer; info: TrackInfo; peaks: Float32Array }> {
    const tempCtx = this.ctx ?? new AudioContext();
    if (!this.ctx) this.ctx = tempCtx;

    const buffer = generateSampleSongBuffer(tempCtx);
    this.stop();
    this.sourceBuffer = buffer;
    this.anchorTrackTime = 0;
    this.loopStart = 0;
    this.loopEnd = buffer.duration;

    return {
      buffer,
      info: {
        name: 'Midnight Echoes (Demo Vocal + Band).wav',
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        channels: buffer.numberOfChannels,
        isSample: true,
      },
      peaks: extractWaveformPeaks(buffer),
    };
  }

  public getSourceBuffer(): AudioBuffer | null {
    return this.sourceBuffer;
  }

  public setLoop(enabled: boolean, startSec: number, endSec: number): void {
    this.loopEnabled = enabled;
    this.loopStart = Math.max(0, startSec);
    this.loopEnd = Math.max(this.loopStart + 0.5, endSec);
    if (this.sourceNode) {
      this.sourceNode.loop = enabled;
      this.sourceNode.loopStart = this.loopStart;
      this.sourceNode.loopEnd = this.loopEnd;
    }
  }

  public updateSettings(settings: AudioSettings, compareOriginal: boolean, immediate = false): void {
    if (!this.ctx || !this.vocalWorklet) return;

    const now = this.ctx.currentTime;
    const tc = immediate ? 0.005 : 0.035;

    // Handle smooth playback speed changes without playhead jumping
    if (Math.abs(this.currentSpeed - settings.playbackSpeed) > 0.0001) {
      if (this.isPlaying) {
        this.anchorTrackTime = this.getCurrentTime();
        this.anchorCtxTime = now;
      }
      this.currentSpeed = settings.playbackSpeed;
      if (this.sourceNode) {
        this.sourceNode.playbackRate.setTargetAtTime(settings.playbackSpeed, now, 0.02);
      }
    }

    // Worklet params
    const params = this.vocalWorklet.parameters as unknown as Map<string, AudioParam>;
    params.get('musicRemoval')?.setTargetAtTime(settings.musicRemoval / 100, now, tc);
    params.get('bleedCleanup')?.setTargetAtTime(settings.bleedCleanup / 100, now, tc);
    params.get('voiceGain')?.setTargetAtTime(dbToGain(settings.voiceVolumeDb), now, tc);
    params.get('pitchSemitones')?.setTargetAtTime(settings.pitchSemitones, now, tc);
    params.get('isKaraoke')?.setValueAtTime(settings.soundMode === 'karaoke' ? 1 : 0, now);
    params.get('isFullMode')?.setValueAtTime(settings.soundMode === 'full' ? 1 : 0, now);
    params.get('bypass')?.setValueAtTime(compareOriginal ? 1 : 0, now);

    // Bypass crossfade
    this.bypassGain?.gain.setTargetAtTime(compareOriginal ? 1 : 0, now, 0.015);
    this.processedGain?.gain.setTargetAtTime(compareOriginal ? 0 : 1, now, 0.015);

    // Filters & EQ
    this.lowCutFilter?.frequency.setTargetAtTime(settings.lowCutHz, now, tc);
    this.highCutFilter?.frequency.setTargetAtTime(settings.highCutHz, now, tc);
    this.warmthFilter?.gain.setTargetAtTime(settings.voiceWarmthDb, now, tc);
    this.clarityFilter?.gain.setTargetAtTime(settings.voiceClarityDb, now, tc);
    this.airFilter?.gain.setTargetAtTime(settings.voiceAirDb, now, tc);

    // Smooth Voice Loudness compressor
    const compRatio = settings.smoothLoudness / 100;
    this.compressor?.threshold.setTargetAtTime(-8 - compRatio * 24, now, tc);
    this.compressor?.ratio.setTargetAtTime(1 + compRatio * 5, now, tc);

    // Reverb Mix & Pre-delay
    const wet = settings.reverbAmount / 100;
    const dry = 1 - wet * 0.42;
    this.dryReverbGain?.gain.setTargetAtTime(dry, now, tc);
    this.wetReverbGain?.gain.setTargetAtTime(wet * 1.18, now, tc);
    this.preDelayNode?.delayTime.setTargetAtTime(settings.delayBeforeEchoMs / 1000, now, tc);
    this.dampingFilter?.frequency.setTargetAtTime(settings.softenEchoHz, now, tc);

    // Stereo width on reverb tail
    const w = settings.stereoWidth / 100;
    const same = 0.5 * (1 + w);
    const cross = 0.5 * (1 - w);
    this.widthMidL?.gain.setTargetAtTime(same, now, tc);
    this.widthMidR?.gain.setTargetAtTime(same, now, tc);
    this.widthSideGainL?.gain.setTargetAtTime(cross, now, tc);
    this.widthSideGainR?.gain.setTargetAtTime(cross, now, tc);

    // Rebuild Impulse Response only when acoustic space/decay/soften changes
    const irKey = `${settings.spaceStyle}|${settings.echoLengthSec.toFixed(2)}|${Math.round(
      settings.softenEchoHz / 100
    )}`;
    if (irKey !== this.lastIrKey && this.convolverNode) {
      this.lastIrKey = irKey;
      this.convolverNode.buffer = generateImpulseResponse(
        this.ctx,
        settings.spaceStyle,
        settings.echoLengthSec,
        settings.softenEchoHz
      );
    }

    this.outputGain?.gain.setTargetAtTime(dbToGain(settings.outputVolumeDb), now, tc);
  }

  public async play(
    settings: AudioSettings,
    compareOriginal: boolean,
    fromTimeSec?: number,
    onEnded?: () => void
  ): Promise<void> {
    if (!this.sourceBuffer) return;
    const ctx = await this.ensureContext(settings, compareOriginal);

    this.stopSourceOnly();

    const startOffset =
      fromTimeSec !== undefined
        ? Math.max(0, Math.min(this.sourceBuffer.duration - 0.05, fromTimeSec))
        : this.anchorTrackTime >= this.sourceBuffer.duration - 0.05
        ? 0
        : this.anchorTrackTime;

    const src = ctx.createBufferSource();
    src.buffer = this.sourceBuffer;
    src.playbackRate.value = settings.playbackSpeed;
    if (this.loopEnabled && this.loopEnd > this.loopStart + 0.2) {
      src.loop = true;
      src.loopStart = this.loopStart;
      src.loopEnd = Math.min(this.sourceBuffer.duration, this.loopEnd);
    }

    src.connect(this.vocalWorklet!);
    src.connect(this.bypassGain!);

    this.onEndedCallback = onEnded ?? null;
    src.onended = () => {
      if (this.sourceNode === src) {
        this.isPlaying = false;
        this.anchorTrackTime = 0;
        this.sourceNode = null;
        this.onEndedCallback?.();
      }
    };

    this.currentSpeed = settings.playbackSpeed;
    this.anchorTrackTime = startOffset;
    this.anchorCtxTime = ctx.currentTime;
    this.isPlaying = true;
    this.sourceNode = src;

    this.updateSettings(settings, compareOriginal, true);
    src.start(0, startOffset);
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.anchorTrackTime = this.getCurrentTime();
    this.isPlaying = false;
    this.stopSourceOnly();
  }

  public stop(): void {
    this.isPlaying = false;
    this.anchorTrackTime = 0;
    this.stopSourceOnly();
  }

  public seek(
    timeSec: number,
    settings: AudioSettings,
    compareOriginal: boolean,
    onEnded?: () => void
  ): void {
    if (!this.sourceBuffer) return;
    const clamped = Math.max(0, Math.min(this.sourceBuffer.duration, timeSec));
    this.anchorTrackTime = clamped;
    if (this.isPlaying) {
      void this.play(settings, compareOriginal, clamped, onEnded);
    }
  }

  private stopSourceOnly(): void {
    if (this.sourceNode) {
      const node = this.sourceNode;
      this.sourceNode = null;
      node.onended = null;
      try {
        node.stop();
      } catch {
        // Ignore if already stopped
      }
      node.disconnect();
    }
  }

  public getCurrentTime(): number {
    if (!this.sourceBuffer) return 0;
    if (!this.isPlaying || !this.ctx) {
      return this.anchorTrackTime;
    }
    const elapsed = (this.ctx.currentTime - this.anchorCtxTime) * this.currentSpeed;
    let t = this.anchorTrackTime + elapsed;

    if (this.loopEnabled && this.loopEnd > this.loopStart + 0.2) {
      const span = this.loopEnd - this.loopStart;
      if (t >= this.loopEnd) {
        t = this.loopStart + ((t - this.loopStart) % span);
      }
    }
    return Math.min(this.sourceBuffer.duration, Math.max(0, t));
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getMeterLevels(): MeterLevels {
    if (!this.leftAnalyser || !this.rightAnalyser || !this.masterAnalyser || !this.isPlaying) {
      this.spectrumData.fill(0);
      return { leftDb: -60, rightDb: -60, spectrum: this.spectrumData };
    }

    this.leftAnalyser.getFloatTimeDomainData(this.meterTmpL);
    this.rightAnalyser.getFloatTimeDomainData(this.meterTmpR);
    this.masterAnalyser.getByteFrequencyData(this.spectrumData);

    const calcDb = (arr: Float32Array) => {
      let sum = 0;
      for (let i = 0; i < arr.length; i++) {
        sum += arr[i] * arr[i];
      }
      const rms = Math.sqrt(sum / arr.length);
      return Math.max(-60, Math.min(0, 20 * Math.log10(rms + 1e-6)));
    };

    return {
      leftDb: calcDb(this.meterTmpL),
      rightDb: calcDb(this.meterTmpR),
      spectrum: this.spectrumData,
    };
  }

  /**
   * Renders the full processed mix offline (100% matching the live DSP chain)
   * using OfflineAudioContext so exported files sound identical to the live preview.
   */
  public async renderOfflineMix(
    settings: AudioSettings,
    normalizeLoudness: boolean,
    onProgress?: (pct: number) => void
  ): Promise<AudioBuffer> {
    if (!this.sourceBuffer) {
      throw new Error('No audio track loaded.');
    }

    onProgress?.(4);
    const vocalAndPitchBuffer = await processOfflineVocalAndPitch(this.sourceBuffer, {
      soundMode: settings.soundMode,
      musicRemoval: settings.musicRemoval,
      bleedCleanup: settings.bleedCleanup,
      voiceVolumeDb: settings.voiceVolumeDb,
      pitchSemitones: settings.pitchSemitones,
      onProgress,
    });

    onProgress?.(52);
    const sampleRate = this.sourceBuffer.sampleRate;
    const speedDuration = vocalAndPitchBuffer.duration / settings.playbackSpeed;
    const tailSec = settings.reverbAmount > 1 ? Math.min(4.5, settings.echoLengthSec * 0.75) : 0.15;
    const totalLength = Math.ceil((speedDuration + tailSec) * sampleRate);

    const offline = new OfflineAudioContext(2, totalLength, sampleRate);

    const src = offline.createBufferSource();
    src.buffer = vocalAndPitchBuffer;
    src.playbackRate.value = settings.playbackSpeed;

    const lowCut = offline.createBiquadFilter();
    lowCut.type = 'highpass';
    lowCut.frequency.value = settings.lowCutHz;
    lowCut.Q.value = 0.707;

    const highCut = offline.createBiquadFilter();
    highCut.type = 'lowpass';
    highCut.frequency.value = settings.highCutHz;
    highCut.Q.value = 0.707;

    const warmth = offline.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.value = 220;
    warmth.gain.value = settings.voiceWarmthDb;

    const clarity = offline.createBiquadFilter();
    clarity.type = 'peaking';
    clarity.frequency.value = 2800;
    clarity.Q.value = 1.05;
    clarity.gain.value = settings.voiceClarityDb;

    const air = offline.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.value = 7500;
    air.gain.value = settings.voiceAirDb;

    const comp = offline.createDynamicsCompressor();
    const compRatio = settings.smoothLoudness / 100;
    comp.threshold.value = -8 - compRatio * 24;
    comp.ratio.value = 1 + compRatio * 5;
    comp.attack.value = 0.012;
    comp.release.value = 0.16;
    comp.knee.value = 12;

    const wet = settings.reverbAmount / 100;
    const dryGain = offline.createGain();
    dryGain.gain.value = 1 - wet * 0.42;

    const wetGain = offline.createGain();
    wetGain.gain.value = wet * 1.18;

    const preDelay = offline.createDelay(0.25);
    preDelay.delayTime.value = settings.delayBeforeEchoMs / 1000;

    const convolver = offline.createConvolver();
    convolver.buffer = generateImpulseResponse(
      offline,
      settings.spaceStyle,
      settings.echoLengthSec,
      settings.softenEchoHz
    );

    const damping = offline.createBiquadFilter();
    damping.type = 'lowpass';
    damping.frequency.value = settings.softenEchoHz;
    damping.Q.value = 0.707;

    // Stereo width on wet reverb
    const w = settings.stereoWidth / 100;
    const same = 0.5 * (1 + w);
    const cross = 0.5 * (1 - w);
    const split = offline.createChannelSplitter(2);
    const merge = offline.createChannelMerger(2);
    const gLL = offline.createGain();
    const gRL = offline.createGain();
    const gLR = offline.createGain();
    const gRR = offline.createGain();
    gLL.gain.value = same;
    gRR.gain.value = same;
    gRL.gain.value = cross;
    gLR.gain.value = cross;

    split.connect(gLL, 0);
    split.connect(gRL, 1);
    gLL.connect(merge, 0, 0);
    gRL.connect(merge, 0, 0);

    split.connect(gLR, 0);
    split.connect(gRR, 1);
    gLR.connect(merge, 0, 1);
    gRR.connect(merge, 0, 1);

    const outGain = offline.createGain();
    outGain.gain.value = dbToGain(settings.outputVolumeDb);

    const limiter = offline.createDynamicsCompressor();
    limiter.threshold.value = -1.2;
    limiter.knee.value = 2;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;

    src.connect(lowCut);
    lowCut.connect(highCut);
    highCut.connect(warmth);
    warmth.connect(clarity);
    clarity.connect(air);
    air.connect(comp);

    comp.connect(dryGain);
    dryGain.connect(outGain);

    comp.connect(preDelay);
    preDelay.connect(convolver);
    convolver.connect(damping);
    damping.connect(split);
    merge.connect(wetGain);
    wetGain.connect(outGain);

    outGain.connect(limiter);
    limiter.connect(offline.destination);

    src.start(0);
    onProgress?.(60);

    const rendered = await offline.startRendering();
    onProgress?.(76);

    if (normalizeLoudness) {
      const ch0 = rendered.getChannelData(0);
      const ch1 = rendered.getChannelData(1);
      let peak = 0;
      for (let i = 0; i < rendered.length; i++) {
        const a = Math.max(Math.abs(ch0[i]), Math.abs(ch1[i]));
        if (a > peak) peak = a;
      }
      if (peak > 0.001) {
        const target = 0.912; // -0.8 dBFS headroom
        const factor = target / peak;
        for (let i = 0; i < rendered.length; i++) {
          ch0[i] *= factor;
          ch1[i] *= factor;
        }
      }
    }

    onProgress?.(80);
    return rendered;
  }
}
