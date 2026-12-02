import { ReverbSpace } from '../types/audio';

/**
 * Generates a realistic, deterministic stereo impulse response AudioBuffer
 * for the selected acoustic space, echo decay length, and high-frequency damping.
 */
export function generateImpulseResponse(
  context: BaseAudioContext,
  space: ReverbSpace,
  decaySec: number,
  softenHz: number
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const clampedDecay = Math.max(0.35, Math.min(8.5, decaySec));
  const length = Math.floor(sampleRate * clampedDecay);
  const buffer = context.createBuffer(2, length, sampleRate);

  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // Deterministic pseudo-random generator so each space sounds consistent
  let seed = 133742;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  // Acoustic character tuning per preset
  let earlyDensity = 12;
  let earlySpreadMs = 35;
  let modulationDepth = 0.0;
  let decayCurvePower = 2.4;

  switch (space) {
    case 'studio-room':
      earlyDensity = 18;
      earlySpreadMs = 22;
      decayCurvePower = 3.0;
      break;
    case 'concert-hall':
      earlyDensity = 24;
      earlySpreadMs = 55;
      decayCurvePower = 2.4;
      break;
    case 'cathedral':
      earlyDensity = 30;
      earlySpreadMs = 85;
      decayCurvePower = 2.0;
      break;
    case 'warm-plate':
      earlyDensity = 36;
      earlySpreadMs = 18;
      decayCurvePower = 2.2;
      break;
    case 'dreamy-space':
      earlyDensity = 28;
      earlySpreadMs = 70;
      modulationDepth = 0.25;
      decayCurvePower = 1.85;
      break;
  }

  // One-pole lowpass damping coefficient controlled by softenHz
  const normalizedCut = Math.max(800, Math.min(18000, softenHz));
  const lpAlpha = Math.exp((-2 * Math.PI * normalizedCut) / sampleRate);
  let prevL = 0;
  let prevR = 0;

  // Build diffuse tail
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const env = Math.pow(1 - t, decayCurvePower);

    // Subtle bloom fade-in for plate & dreamy spaces
    const attackSamples = space === 'dreamy-space' ? sampleRate * 0.045 : sampleRate * 0.008;
    const attackEnv = i < attackSamples ? i / attackSamples : 1;

    // Gentle stereo shimmer modulation for dreamy-space
    const mod =
      modulationDepth > 0
        ? 1 + modulationDepth * Math.sin((2 * Math.PI * i * 0.65) / sampleRate)
        : 1;

    const rawL = nextRand() * env * attackEnv * mod;
    const rawR = nextRand() * env * attackEnv * (2 - mod);

    // Progressive high-frequency absorption as the echo decays
    const dynamicAlpha = Math.min(0.96, lpAlpha + t * (1 - lpAlpha) * 0.55);
    prevL = (1 - dynamicAlpha) * rawL + dynamicAlpha * prevL;
    prevR = (1 - dynamicAlpha) * rawR + dynamicAlpha * prevR;

    left[i] = prevL;
    right[i] = prevR;
  }

  // Inject crisp early reflections for realistic room boundaries
  for (let r = 0; r < earlyDensity; r++) {
    const ratio = (r + 1) / earlyDensity;
    const tapMs = 4 + ratio * earlySpreadMs;
    const tapIdx = Math.min(length - 1, Math.floor((tapMs / 1000) * sampleRate));
    const tapGain = 0.55 * Math.pow(1 - ratio, 1.3);
    const signL = r % 2 === 0 ? 1 : -1;
    const signR = r % 3 === 0 ? -1 : 1;

    left[tapIdx] += tapGain * signL;
    const rightOffset = Math.min(length - 1, tapIdx + Math.floor(sampleRate * 0.0017));
    right[rightOffset] += tapGain * signR;
  }

  // Normalize RMS energy so switching spaces keeps consistent perceived loudness
  let energy = 0;
  for (let i = 0; i < length; i++) {
    energy += left[i] * left[i] + right[i] * right[i];
  }
  const rms = Math.sqrt(energy / (length * 2));
  const targetRms = 0.09;
  const scale = rms > 1e-6 ? targetRms / rms : 1;

  for (let i = 0; i < length; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  return buffer;
}
