/**
 * Self-contained AudioWorkletProcessor code compiled via Blob URL.
 * Performs real-time STFT Spectral Mid-Side Vocal Isolation + Dual-Window Pitch Shifting.
 */
export const VOCAL_WORKLET_CODE = `
function fftInPlace(real, imag, inverse) {
  const n = real.length;
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = real[i]; real[i] = real[j]; real[j] = tr;
      const ti = imag[i]; imag[i] = imag[j]; imag[j] = ti;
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

class VocalProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'musicRemoval', defaultValue: 0.72, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'bleedCleanup', defaultValue: 0.45, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'voiceGain', defaultValue: 1.18, minValue: 0, maxValue: 4, automationRate: 'k-rate' },
      { name: 'pitchSemitones', defaultValue: 0, minValue: -6, maxValue: 6, automationRate: 'k-rate' },
      { name: 'isKaraoke', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'isFullMode', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'bypass', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }
    ];
  }

  constructor() {
    super();
    this.N = 2048;
    this.H = 512;
    this.halfN = 1024;
    this.bufMask = 8191;

    this.inRingL = new Float32Array(8192);
    this.inRingR = new Float32Array(8192);
    this.outRingL = new Float32Array(8192);
    this.outRingR = new Float32Array(8192);

    this.inWrite = this.N;
    this.outRead = 0;
    this.hopCounter = 0;

    this.win = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) {
      this.win[i] = Math.sin((Math.PI * i) / this.N);
    }

    this.realL = new Float32Array(this.N);
    this.imagL = new Float32Array(this.N);
    this.realR = new Float32Array(this.N);
    this.imagR = new Float32Array(this.N);
    this.prevMask = new Float32Array(this.halfN + 1);

    const binHz = sampleRate / this.N;
    this.vocalWeight = new Float32Array(this.halfN + 1);
    for (let k = 0; k <= this.halfN; k++) {
      const hz = k * binHz;
      if (hz < 110) {
        this.vocalWeight[k] = 0.015;
      } else if (hz < 220) {
        this.vocalWeight[k] = 0.015 + 0.985 * ((hz - 110) / 110);
      } else if (hz <= 5800) {
        this.vocalWeight[k] = 1.0;
      } else if (hz <= 9200) {
        this.vocalWeight[k] = 1.0 - 0.85 * ((hz - 5800) / 3400);
      } else {
        this.vocalWeight[k] = 0.12;
      }
    }

    // Pitch shifter ring buffers
    this.grainSize = 2048;
    this.pRingSize = 4096;
    this.pRingL = new Float32Array(this.pRingSize);
    this.pRingR = new Float32Array(this.pRingSize);
    this.pWrite = 0;
    this.pPhase = 0;
  }

  processFrame(removal, cleanup, voiceGain, isKaraoke, isFullMode) {
    const N = this.N;
    const halfN = this.halfN;
    const effRemoval = isFullMode > 0.5 ? removal * 0.25 : removal;
    const beta = 0.25 + 1.8 * effRemoval + 14.0 * Math.pow(effRemoval, 3.2);
    const maskPower = 1.2 + 2.0 * effRemoval;

    const frameStart = (this.inWrite - N) & this.bufMask;
    for (let i = 0; i < N; i++) {
      const idx = (frameStart + i) & this.bufMask;
      const w = this.win[i];
      this.realL[i] = this.inRingL[idx] * w;
      this.realR[i] = this.inRingR[idx] * w;
      this.imagL[i] = 0;
      this.imagR[i] = 0;
    }

    fftInPlace(this.realL, this.imagL, false);
    fftInPlace(this.realR, this.imagR, false);

    const binHz = sampleRate / N;
    let frameSideSum = 0;
    let frameCenterVocalEnergy = 0;
    let vocalBinsCount = 0;
    for (let k = 4; k <= halfN; k++) {
      const lr = this.realL[k];
      const li = this.imagL[k];
      const rr = this.realR[k];
      const ri = this.imagR[k];
      const sr = 0.5 * (lr - rr);
      const si = 0.5 * (li - ri);
      const mr = 0.5 * (lr + rr);
      const mi = 0.5 * (li + ri);
      frameSideSum += sr * sr + si * si;
      const hz = k * binHz;
      if (hz >= 220 && hz <= 4200) {
        frameCenterVocalEnergy += Math.max(0, mr * mr + mi * mi - (sr * sr + si * si) * 2.0);
        vocalBinsCount++;
      }
    }
    const avgSideFloor = frameSideSum / (halfN - 3);
    const avgVocalActivity = vocalBinsCount > 0 ? frameCenterVocalEnergy / vocalBinsCount : 0;
    const gateThreshold = (0.0004 + cleanup * 0.012) * Math.max(1, avgSideFloor * 0.12);
    const frameGate =
      isKaraoke < 0.5 && effRemoval > 0.45 && cleanup > 0.05
        ? Math.min(1, Math.max(0.02, avgVocalActivity / (avgVocalActivity + gateThreshold)))
        : 1;

    for (let k = 0; k <= halfN; k++) {
      const lr = this.realL[k];
      const li = this.imagL[k];
      const rr = this.realR[k];
      const ri = this.imagR[k];

      const mr = 0.5 * (lr + rr);
      const mi = 0.5 * (li + ri);
      const sr = 0.5 * (lr - rr);
      const si = 0.5 * (li - ri);

      const eM = mr * mr + mi * mi;
      const eS = sr * sr + si * si;

      let centerRatio = (eM - beta * eS) / (eM + eS + 1e-12);
      if (centerRatio < 0) centerRatio = 0;
      if (centerRatio > 1) centerRatio = 1;
      let centerMask = Math.pow(centerRatio, maskPower);

      if (isKaraoke < 0.5 && cleanup > 0.01 && effRemoval > 0.2) {
        const bleedThreshold = eS * (1.2 + cleanup * 7.5) + avgSideFloor * (0.15 + cleanup * 1.4);
        const wiener = Math.max(0, (eM - bleedThreshold) / (eM + 1e-12));
        centerMask *= (1 - cleanup * 0.85) + cleanup * 0.85 * wiener;
      }

      const targetMask =
        centerMask * (1 - effRemoval * (1 - this.vocalWeight[k])) * frameGate;
      const smoothMask = this.prevMask[k] * 0.38 + targetMask * 0.62;
      this.prevMask[k] = smoothMask;

      const vr = mr * smoothMask;
      const vi = mi * smoothMask;

      const blr = lr - vr;
      const bli = li - vi;
      const brr = rr - vr;
      const bri = ri - vi;

      let outBinLR, outBinLI, outBinRR, outBinRI;
      if (isKaraoke > 0.5) {
        const hz = k * binHz;
        const keepCenterForBass = hz < 120 ? 1.0 : 1.0 - effRemoval;
        outBinLR = blr + vr * keepCenterForBass;
        outBinLI = bli + vi * keepCenterForBass;
        outBinRR = brr + vr * keepCenterForBass;
        outBinRI = bri + vi * keepCenterForBass;
      } else {
        const musicKeep = Math.pow(1.0 - effRemoval, 1.45);
        outBinLR = vr * voiceGain + blr * musicKeep;
        outBinLI = vi * voiceGain + bli * musicKeep;
        outBinRR = vr * voiceGain + brr * musicKeep;
        outBinRI = vi * voiceGain + bri * musicKeep;
      }

      this.realL[k] = outBinLR;
      this.imagL[k] = outBinLI;
      this.realR[k] = outBinRR;
      this.imagR[k] = outBinRI;

      if (k > 0 && k < halfN) {
        const sym = N - k;
        this.realL[sym] = outBinLR;
        this.imagL[sym] = -outBinLI;
        this.realR[sym] = outBinRR;
        this.imagR[sym] = -outBinRI;
      }
    }

    fftInPlace(this.realL, this.imagL, true);
    fftInPlace(this.realR, this.imagR, true);

    const outStart = (this.outRead + this.N) & this.bufMask;
    for (let i = 0; i < N; i++) {
      const idx = (outStart + i) & this.bufMask;
      const w = this.win[i] * 0.5;
      this.outRingL[idx] += this.realL[i] * w;
      this.outRingR[idx] += this.realR[i] * w;
    }
  }

  readPitchDelay(ring, delaySamples) {
    let pos = this.pWrite - delaySamples;
    while (pos < 0) pos += this.pRingSize;
    while (pos >= this.pRingSize) pos -= this.pRingSize;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) & (this.pRingSize - 1);
    const frac = pos - i0;
    return ring[i0] * (1 - frac) + ring[i1] * frac;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0 || !output || output.length === 0) {
      return true;
    }

    const inL = input[0];
    const inR = input.length > 1 ? input[1] : input[0];
    const outL = output[0];
    const outR = output.length > 1 ? output[1] : output[0];
    const frames = inL.length;

    const removal = parameters.musicRemoval[0];
    const cleanup = parameters.bleedCleanup[0];
    const voiceGain = parameters.voiceGain[0];
    const pitchSemitones = parameters.pitchSemitones[0];
    const isKaraoke = parameters.isKaraoke[0];
    const isFullMode = parameters.isFullMode[0];
    const bypass = parameters.bypass[0] > 0.5;

    const pitchActive = Math.abs(pitchSemitones) > 0.05;
    const pitchRatio = pitchActive ? Math.pow(2, pitchSemitones / 12) : 1;
    const phaseInc = (1 - pitchRatio) / this.grainSize;

    for (let i = 0; i < frames; i++) {
      const sL = inL[i];
      const sR = inR[i];

      this.inRingL[this.inWrite] = sL;
      this.inRingR[this.inWrite] = sR;
      this.inWrite = (this.inWrite + 1) & this.bufMask;

      let procL = this.outRingL[this.outRead];
      let procR = this.outRingR[this.outRead];
      this.outRingL[this.outRead] = 0;
      this.outRingR[this.outRead] = 0;
      this.outRead = (this.outRead + 1) & this.bufMask;

      this.hopCounter++;
      if (this.hopCounter >= this.H) {
        this.hopCounter = 0;
        this.processFrame(removal, cleanup, voiceGain, isKaraoke, isFullMode);
      }

      this.pRingL[this.pWrite] = procL;
      this.pRingR[this.pWrite] = procR;

      if (pitchActive && !bypass) {
        const p1 = this.pPhase - Math.floor(this.pPhase);
        const p2 = (p1 + 0.5) % 1.0;
        const w1 = 0.5 * (1 - Math.cos(2 * Math.PI * p1));
        const w2 = 0.5 * (1 - Math.cos(2 * Math.PI * p2));
        procL =
          this.readPitchDelay(this.pRingL, p1 * this.grainSize) * w1 +
          this.readPitchDelay(this.pRingL, p2 * this.grainSize) * w2;
        procR =
          this.readPitchDelay(this.pRingR, p1 * this.grainSize) * w1 +
          this.readPitchDelay(this.pRingR, p2 * this.grainSize) * w2;
        this.pPhase += phaseInc;
        if (this.pPhase >= 1) this.pPhase -= 1;
        if (this.pPhase < 0) this.pPhase += 1;
      }

      this.pWrite = (this.pWrite + 1) & (this.pRingSize - 1);

      if (bypass) {
        outL[i] = sL;
        outR[i] = sR;
      } else {
        outL[i] = procL;
        outR[i] = procR;
      }
    }
    return true;
  }
}

registerProcessor('vocal-processor', VocalProcessor);
`;
