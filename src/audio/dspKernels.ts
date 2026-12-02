/**
 * In-place Radix-2 Cooley-Tukey FFT for real/imag Float32Array buffers of length N (power of 2).
 */
export function fftInPlace(real: Float32Array, imag: Float32Array, inverse: boolean): void {
  const n = real.length;
  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const halfLen = len >> 1;
    const angle = (sign * 2 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);

    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let k = 0; k < halfLen; k++) {
        const idx1 = i + k;
        const idx2 = idx1 + halfLen;
        const tr = real[idx2] * wR - imag[idx2] * wI;
        const ti = real[idx2] * wI + imag[idx2] * wR;

        real[idx2] = real[idx1] - tr;
        imag[idx2] = imag[idx1] - ti;
        real[idx1] += tr;
        imag[idx1] += ti;

        const nextWR = wR * wStepR - wI * wStepI;
        wI = wR * wStepI + wI * wStepR;
        wR = nextWR;
      }
    }
  }

  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      real[i] *= invN;
      imag[i] *= invN;
    }
  }
}

export interface OfflineDspOptions {
  soundMode: 'vocals-only' | 'balanced' | 'full' | 'karaoke';
  musicRemoval: number; // 0..100
  bleedCleanup: number; // 0..100
  voiceVolumeDb: number;
  pitchSemitones: number; // -6..+6
  onProgress?: (pct: number) => void;
}

/**
 * Offline STFT Spectral Vocal Isolator + Wiener Bleed Gate + Granular Dual-Delay Pitch Shifter.
 * Matches the real-time AudioWorklet processor algorithm sample-for-sample.
 */
export async function processOfflineVocalAndPitch(
  sourceBuffer: AudioBuffer,
  options: OfflineDspOptions
): Promise<AudioBuffer> {
  const sampleRate = sourceBuffer.sampleRate;
  const totalSamples = sourceBuffer.length;
  const srcL = sourceBuffer.getChannelData(0);
  const srcR = sourceBuffer.numberOfChannels > 1 ? sourceBuffer.getChannelData(1) : srcL;

  const outL = new Float32Array(totalSamples);
  const outR = new Float32Array(totalSamples);

  const removal = Math.max(0, Math.min(1, options.musicRemoval / 100));
  const cleanup = Math.max(0, Math.min(1, options.bleedCleanup / 100));
  const voiceLinear = Math.pow(10, options.voiceVolumeDb / 20);
  const isKaraoke = options.soundMode === 'karaoke';
  const effectiveRemoval = options.soundMode === 'full' ? removal * 0.25 : removal;

  // Step 1: STFT Spectral Mid-Side Vocal Separator (N=2048, Hop=512)
  const N = 2048;
  const H = 512;
  const halfN = N >> 1;

  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    win[i] = Math.sin((Math.PI * i) / N);
  }

  const realL = new Float32Array(N);
  const imagL = new Float32Array(N);
  const realR = new Float32Array(N);
  const imagR = new Float32Array(N);

  const beta = 0.75 + 3.4 * effectiveRemoval + 1.6 * effectiveRemoval * cleanup;
  const maskPower = 1.0 + 0.65 * effectiveRemoval;
  const invNormSq = 1 / (1024 * 1024);
  const binHz = sampleRate / N;

  const vocalWeight = new Float32Array(halfN + 1);
  for (let k = 0; k <= halfN; k++) {
    const hz = k * binHz;
    if (hz < 90) {
      vocalWeight[k] = 0.04;
    } else if (hz < 185) {
      vocalWeight[k] = 0.04 + 0.96 * ((hz - 90) / 95);
    } else if (hz <= 5800) {
      vocalWeight[k] = 1.0;
    } else if (hz <= 8500) {
      vocalWeight[k] = 1.0 - 0.88 * ((hz - 5800) / 2700);
    } else {
      vocalWeight[k] = 0.08;
    }
  }

  const rawMask = new Float32Array(halfN + 1);
  const prevMask = new Float32Array(halfN + 1);
  let prevGate = 1.0;
  const musicKeep = effectiveRemoval >= 0.98 ? 0 : Math.pow(1.0 - effectiveRemoval, 1.8);
  const vocalMakeup = isKaraoke ? 1.0 : 1.0 + effectiveRemoval * 0.32;
  const effectiveVoiceGain = voiceLinear * vocalMakeup;

  const totalFrames = Math.ceil((totalSamples + N) / H);
  for (let frame = 0; frame < totalFrames; frame++) {
    const start = frame * H - halfN;

    for (let i = 0; i < N; i++) {
      const idx = start + i;
      const w = win[i];
      if (idx >= 0 && idx < totalSamples) {
        realL[i] = srcL[idx] * w;
        realR[i] = srcR[idx] * w;
      } else {
        realL[i] = 0;
        realR[i] = 0;
      }
      imagL[i] = 0;
      imagR[i] = 0;
    }

    fftInPlace(realL, imagL, false);
    fftInPlace(realR, imagR, false);

    let midCoreSum = 0;
    let sideCoreSum = 0;

    for (let k = 0; k <= halfN; k++) {
      const lr = realL[k];
      const li = imagL[k];
      const rr = realR[k];
      const ri = imagR[k];

      const mr = 0.5 * (lr + rr);
      const mi = 0.5 * (li + ri);
      const sr = 0.5 * (lr - rr);
      const si = 0.5 * (li - ri);

      const eM = (mr * mr + mi * mi) * invNormSq;
      const eS = (sr * sr + si * si) * invNormSq;

      const hz = k * binHz;
      if (hz >= 180 && hz <= 4200) {
        midCoreSum += eM;
        sideCoreSum += eS;
      }

      let centerRatio = (eM - beta * eS) / (eM + eS + 1e-12);
      if (centerRatio < 0) centerRatio = 0;
      if (centerRatio > 1) centerRatio = 1;
      let centerMask = Math.pow(centerRatio, maskPower);

      if (!isKaraoke && cleanup > 0.01 && effectiveRemoval > 0.2) {
        const bleedThresh = eS * (1.2 + cleanup * 3.2);
        const wiener = Math.max(0, (eM - bleedThresh) / (eM + 1e-12));
        const wienerBlend = cleanup * 0.72;
        centerMask *= (1 - wienerBlend) + wienerBlend * wiener;
      }

      rawMask[k] = centerMask;
    }

    let frameGate = 1.0;
    if (!isKaraoke && effectiveRemoval > 0.35 && cleanup > 0.02) {
      const sideThreshRatio = 1.15 + cleanup * 1.1;
      const excessMid = Math.max(0, midCoreSum - sideCoreSum * sideThreshRatio);
      const dominance = excessMid / (midCoreSum + 1e-12);
      const openPoint = 0.14 + cleanup * 0.14;
      const normDom = Math.min(1.0, dominance / openPoint);
      const gateFloor = Math.max(0.08, 1.0 - cleanup * 0.92);
      const smoothCurve = normDom * normDom * (3 - 2 * normDom);
      const rawGate = gateFloor + (1.0 - gateFloor) * smoothCurve;
      const coeff = rawGate > prevGate ? 0.65 : 0.09;
      prevGate = prevGate * (1 - coeff) + rawGate * coeff;
      frameGate = prevGate;
    } else {
      prevGate = 1.0;
    }

    for (let k = 0; k <= halfN; k++) {
      const lr = realL[k];
      const li = imagL[k];
      const rr = realR[k];
      const ri = imagR[k];

      const mr = 0.5 * (lr + rr);
      const mi = 0.5 * (li + ri);

      const prevK = k > 0 ? rawMask[k - 1] : rawMask[k];
      const nextK = k < halfN ? rawMask[k + 1] : rawMask[k];
      const freqSmoothed = 0.22 * prevK + 0.56 * rawMask[k] + 0.22 * nextK;

      const targetMask =
        freqSmoothed * (1 - effectiveRemoval * (1 - vocalWeight[k])) * frameGate;
      const tCoeff = targetMask > prevMask[k] ? 0.62 : 0.24;
      const smoothMask = prevMask[k] * (1 - tCoeff) + targetMask * tCoeff;
      prevMask[k] = smoothMask;

      const vr = mr * smoothMask;
      const vi = mi * smoothMask;

      const blr = lr - vr;
      const bli = li - vi;
      const brr = rr - vr;
      const bri = ri - vi;

      let outBinLR: number;
      let outBinLI: number;
      let outBinRR: number;
      let outBinRI: number;

      if (isKaraoke) {
        const hz = k * binHz;
        const keepCenterForBass = hz < 120 ? 1.0 : 1.0 - effectiveRemoval;
        outBinLR = blr + vr * keepCenterForBass;
        outBinLI = bli + vi * keepCenterForBass;
        outBinRR = brr + vr * keepCenterForBass;
        outBinRI = bri + vi * keepCenterForBass;
      } else {
        outBinLR = vr * effectiveVoiceGain + blr * musicKeep;
        outBinLI = vi * effectiveVoiceGain + bli * musicKeep;
        outBinRR = vr * effectiveVoiceGain + brr * musicKeep;
        outBinRI = vi * effectiveVoiceGain + bri * musicKeep;
      }

      realL[k] = outBinLR;
      imagL[k] = outBinLI;
      realR[k] = outBinRR;
      imagR[k] = outBinRI;

      if (k > 0 && k < halfN) {
        const sym = N - k;
        realL[sym] = outBinLR;
        imagL[sym] = -outBinLI;
        realR[sym] = outBinRR;
        imagR[sym] = -outBinRI;
      }
    }

    fftInPlace(realL, imagL, true);
    fftInPlace(realR, imagR, true);

    for (let i = 0; i < N; i++) {
      const idx = start + i;
      if (idx >= 0 && idx < totalSamples) {
        const w = win[i] * 0.5;
        outL[idx] += realL[i] * w;
        outR[idx] += realR[i] * w;
      }
    }

    if (frame % 240 === 0) {
      if (options.onProgress) {
        options.onProgress(Math.min(45, Math.round((frame / totalFrames) * 45)));
      }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  // Step 2: Dual-Windowed Granular Delay-Line Pitch Shifter (if pitch !== 0)
  if (Math.abs(options.pitchSemitones) > 0.05) {
    const pitchRatio = Math.pow(2, options.pitchSemitones / 12);
    const grainSize = 2048;
    const ringSize = grainSize * 2;
    const ringL = new Float32Array(ringSize);
    const ringR = new Float32Array(ringSize);
    const shiftedL = new Float32Array(totalSamples);
    const shiftedR = new Float32Array(totalSamples);

    let writeIdx = 0;
    let phase = 0;
    const phaseInc = (1 - pitchRatio) / grainSize;

    const readDelay = (ring: Float32Array, delaySamples: number) => {
      let readPos = writeIdx - delaySamples;
      while (readPos < 0) readPos += ringSize;
      while (readPos >= ringSize) readPos -= ringSize;
      const i0 = Math.floor(readPos);
      const i1 = (i0 + 1) % ringSize;
      const frac = readPos - i0;
      return ring[i0] * (1 - frac) + ring[i1] * frac;
    };

    for (let i = 0; i < totalSamples; i++) {
      ringL[writeIdx] = outL[i];
      ringR[writeIdx] = outR[i];

      const p1 = phase - Math.floor(phase);
      const p2 = (p1 + 0.5) % 1.0;

      const d1 = p1 * grainSize;
      const d2 = p2 * grainSize;

      const w1 = 0.5 * (1 - Math.cos(2 * Math.PI * p1));
      const w2 = 0.5 * (1 - Math.cos(2 * Math.PI * p2));

      shiftedL[i] = readDelay(ringL, d1) * w1 + readDelay(ringL, d2) * w2;
      shiftedR[i] = readDelay(ringR, d1) * w1 + readDelay(ringR, d2) * w2;

      writeIdx = (writeIdx + 1) % ringSize;
      phase += phaseInc;
      if (phase >= 1) phase -= 1;
      if (phase < 0) phase += 1;
    }

    outL.set(shiftedL);
    outR.set(shiftedR);
  }

  const result = new AudioBuffer({
    length: totalSamples,
    numberOfChannels: 2,
    sampleRate,
  });
  result.copyToChannel(outL, 0);
  result.copyToChannel(outR, 1);

  return result;
}

/**
 * Generates a realistic 16-second stereo sample song with:
 * - Centered expressive vocal melody (formant-shaped singing voice + vibrato)
 * - Stereo-panned electric piano chords, decorrelated synth pad, sub-bass/kick, and hi-hats
 */
export function generateSampleSongBuffer(context: BaseAudioContext): AudioBuffer {
  const sampleRate = context.sampleRate;
  const duration = 16.0;
  const length = Math.floor(sampleRate * duration);
  const buffer = context.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const chords = [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [130.81, 196.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 392.0],
  ];

  const melody: Array<[number, number, number]> = [
    [0.4, 0.85, 440.0],
    [1.3, 0.65, 523.25],
    [2.0, 1.45, 493.88],
    [4.3, 0.85, 392.0],
    [5.2, 0.65, 440.0],
    [5.9, 1.5, 523.25],
    [8.3, 0.75, 587.33],
    [9.1, 0.7, 523.25],
    [9.85, 1.65, 659.25],
    [12.2, 0.8, 587.33],
    [13.05, 0.7, 493.88],
    [13.8, 1.8, 440.0],
  ];

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const barIdx = Math.min(3, Math.floor(t / 4.0));
    const barTime = t - barIdx * 4.0;
    const beatTime = t % 0.5;
    const chord = chords[barIdx];

    // 1. Wide Stereo Warm Pad (true stereo phase-offset per voice so L != R)
    let padL = 0;
    let padR = 0;
    for (let n = 0; n < chord.length; n++) {
      const f = chord[n];
      const phaseOffset = (n % 2 === 0 ? 1 : -1) * 1.15;
      padL += Math.sin(2 * Math.PI * f * t) * 0.06;
      padR += Math.sin(2 * Math.PI * f * t + phaseOffset) * 0.06;
    }

    // 2. Stereo Panned Pluck Arpeggio
    const step = Math.floor(t / 0.25) % 4;
    const stepTime = t % 0.25;
    const arpFreq = chord[step] * 2;
    const arpEnv = Math.exp(-stepTime * 11) * 0.16;
    const arpSig =
      (Math.sin(2 * Math.PI * arpFreq * t) + 0.3 * Math.sin(4 * Math.PI * arpFreq * t)) *
      arpEnv;
    const pan = step % 2 === 0 ? 0.88 : 0.12;
    const arpL = arpSig * Math.cos((pan * Math.PI) / 2);
    const arpR = arpSig * Math.sin((pan * Math.PI) / 2);

    // 3. Punchy Sub Bass & Kick (< 110Hz)
    const bassFreq = chord[0] * 0.5;
    const bassEnv = Math.exp(-barTime * 0.45) * 0.22;
    const bassSig = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv;

    const kickEnv = Math.exp(-beatTime * 22);
    const kickFreq = 46 + 95 * Math.exp(-beatTime * 35);
    const kickSig = Math.sin(2 * Math.PI * kickFreq * beatTime) * kickEnv * 0.28;

    // 4. Stereo Hi-Hat tick
    const hatTime = (t + 0.25) % 0.5;
    const hatEnv = Math.exp(-hatTime * 42) * 0.07;
    const noise = Math.sin(i * 12.9898) * 43758.5453;
    const white = (noise - Math.floor(noise)) * 2 - 1;
    const hatL = white * hatEnv * 0.9;
    const hatR = -white * hatEnv * 0.7;

    // 5. Centered Singing Voice Synth (L === R strictly)
    let vocal = 0;
    for (let m = 0; m < melody.length; m++) {
      const [start, dur, freq] = melody[m];
      if (t >= start && t <= start + dur) {
        const localT = t - start;
        const attack = Math.min(1, localT / 0.07);
        const release = Math.min(1, (start + dur - t) / 0.12);
        const env = attack * release;

        const vibDepth = localT > 0.15 ? Math.min(1, (localT - 0.15) / 0.2) * 0.008 : 0;
        const f = freq * (1 + vibDepth * Math.sin(2 * Math.PI * 5.4 * localT));

        let voiceHarm = 0;
        for (let h = 1; h <= 9; h++) {
          const fh = f * h;
          const formant1 = Math.exp(-Math.pow((fh - 680) / 320, 2));
          const formant2 = 0.75 * Math.exp(-Math.pow((fh - 1450) / 420, 2));
          const formant3 = 0.45 * Math.exp(-Math.pow((fh - 2750) / 550, 2));
          const amp = 0.35 / h + formant1 * 0.48 + formant2 * 0.34 + formant3 * 0.22;
          voiceHarm += Math.sin(2 * Math.PI * fh * localT) * amp;
        }
        vocal += voiceHarm * env * 0.28;
      }
    }

    const fadeOut = t > duration - 0.6 ? Math.max(0, (duration - t) / 0.6) : 1;

    left[i] = (padL + arpL + bassSig + kickSig + hatL + vocal) * fadeOut;
    right[i] = (padR + arpR + bassSig + kickSig + hatR + vocal) * fadeOut;
  }

  return buffer;
}
