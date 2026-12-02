import { createMp3Encoder, createOggEncoder } from 'wasm-media-encoders';
import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4ArrayBufferTarget } from 'mp4-muxer';
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmArrayBufferTarget } from 'webm-muxer';
import { ExportFormat, ExportQuality } from '../types/audio';

export interface FormatCapabilities {
  aacM4a: boolean;
  opusWebm: boolean;
}

export async function detectExportCapabilities(): Promise<FormatCapabilities> {
  let aacM4a = false;
  let opusWebm = false;

  if (typeof AudioEncoder !== 'undefined') {
    try {
      const aacCheck = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 256000,
      });
      aacM4a = Boolean(aacCheck.supported);
    } catch {
      aacM4a = false;
    }

    try {
      const opusCheck = await AudioEncoder.isConfigSupported({
        codec: 'opus',
        sampleRate: 48000,
        numberOfChannels: 2,
        bitrate: 192000,
      });
      opusWebm = Boolean(opusCheck.supported);
    } catch {
      opusWebm = false;
    }
  }

  return { aacM4a, opusWebm };
}

function clampSample(v: number): number {
  if (v > 1) return 1;
  if (v < -1) return -1;
  return v;
}

/**
 * Encodes an AudioBuffer to 16-bit or 24-bit PCM WAV.
 */
export function encodeWav(buffer: AudioBuffer, bitDepth: 16 | 24): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numSamples = buffer.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;

  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const ch0 = buffer.getChannelData(0);
  const ch1 = numChannels > 1 ? buffer.getChannelData(1) : ch0;

  let offset = 44;
  if (bitDepth === 16) {
    for (let i = 0; i < numSamples; i++) {
      const s0 = clampSample(ch0[i]);
      view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7fff, true);
      offset += 2;
      if (numChannels > 1) {
        const s1 = clampSample(ch1[i]);
        view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7fff, true);
        offset += 2;
      }
    }
  } else {
    for (let i = 0; i < numSamples; i++) {
      const s0 = Math.round(clampSample(ch0[i]) * 0x7fffff);
      view.setUint8(offset, s0 & 0xff);
      view.setUint8(offset + 1, (s0 >> 8) & 0xff);
      view.setUint8(offset + 2, (s0 >> 16) & 0xff);
      offset += 3;
      if (numChannels > 1) {
        const s1 = Math.round(clampSample(ch1[i]) * 0x7fffff);
        view.setUint8(offset, s1 & 0xff);
        view.setUint8(offset + 1, (s1 >> 8) & 0xff);
        view.setUint8(offset + 2, (s1 >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return merged;
}

export async function encodeMp3(
  buffer: AudioBuffer,
  quality: ExportQuality,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const encoder = await createMp3Encoder();
  const bitrate = quality === 'standard' ? 192 : quality === 'high' ? 256 : 320;
  const channels = buffer.numberOfChannels > 1 ? 2 : 1;

  encoder.configure({
    channels,
    sampleRate: buffer.sampleRate,
    bitrate,
  });

  const left = buffer.getChannelData(0);
  const right = channels === 2 ? buffer.getChannelData(1) : left;
  const blockSize = 4096;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < buffer.length; i += blockSize) {
    const end = Math.min(buffer.length, i + blockSize);
    const lSlice = left.subarray(i, end);
    const rSlice = right.subarray(i, end);
    const encoded = encoder.encode(channels === 2 ? [lSlice, rSlice] : [lSlice]);
    if (encoded.length > 0) {
      chunks.push(new Uint8Array(encoded));
    }
    if ((i / blockSize) % 24 === 0) {
      onProgress?.(80 + Math.round((i / buffer.length) * 18));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const tail = encoder.finalize();
  if (tail.length > 0) chunks.push(new Uint8Array(tail));

  const bytes = concatUint8Arrays(chunks);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/mpeg' });
}

export async function encodeOgg(
  buffer: AudioBuffer,
  quality: ExportQuality,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const encoder = await createOggEncoder();
  const vbrQuality = quality === 'standard' ? 0.5 : quality === 'high' ? 0.78 : 0.95;
  const channels = buffer.numberOfChannels > 1 ? 2 : 1;

  encoder.configure({
    channels,
    sampleRate: buffer.sampleRate,
    vbrQuality,
  });

  const left = buffer.getChannelData(0);
  const right = channels === 2 ? buffer.getChannelData(1) : left;
  const blockSize = 4096;
  const chunks: Uint8Array[] = [];

  for (let i = 0; i < buffer.length; i += blockSize) {
    const end = Math.min(buffer.length, i + blockSize);
    const lSlice = left.subarray(i, end);
    const rSlice = right.subarray(i, end);
    const encoded = encoder.encode(channels === 2 ? [lSlice, rSlice] : [lSlice]);
    if (encoded.length > 0) {
      chunks.push(new Uint8Array(encoded));
    }
    if ((i / blockSize) % 24 === 0) {
      onProgress?.(80 + Math.round((i / buffer.length) * 18));
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const tail = encoder.finalize();
  if (tail.length > 0) chunks.push(new Uint8Array(tail));

  const bytes = concatUint8Arrays(chunks);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/ogg' });
}

async function encodeWithWebCodecs(
  buffer: AudioBuffer,
  format: 'm4a' | 'webm',
  quality: ExportQuality,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const sampleRate = buffer.sampleRate;
  const channels = Math.min(2, buffer.numberOfChannels);
  const bitrate =
    quality === 'standard' ? 160000 : quality === 'high' ? 256000 : 320000;

  if (format === 'm4a') {
    const target = new Mp4ArrayBufferTarget();
    const muxer = new Mp4Muxer({
      target,
      audio: {
        codec: 'aac',
        numberOfChannels: channels,
        sampleRate,
      },
      fastStart: 'in-memory',
    });

    const encoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        throw err;
      },
    });

    encoder.configure({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: channels,
      bitrate,
    });

    await feedAudioDataFrames(encoder, buffer, channels, onProgress);
    await encoder.flush();
    encoder.close();
    muxer.finalize();

    return new Blob([target.buffer], { type: 'audio/mp4' });
  } else {
    const target = new WebmArrayBufferTarget();
    const muxer = new WebmMuxer({
      target,
      audio: {
        codec: 'A_OPUS',
        numberOfChannels: channels,
        sampleRate,
      },
    });

    const encoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        throw err;
      },
    });

    encoder.configure({
      codec: 'opus',
      sampleRate,
      numberOfChannels: channels,
      bitrate,
    });

    await feedAudioDataFrames(encoder, buffer, channels, onProgress);
    await encoder.flush();
    encoder.close();
    muxer.finalize();

    return new Blob([target.buffer], { type: 'audio/webm' });
  }
}

async function feedAudioDataFrames(
  encoder: AudioEncoder,
  buffer: AudioBuffer,
  channels: number,
  onProgress?: (pct: number) => void
): Promise<void> {
  const ch0 = buffer.getChannelData(0);
  const ch1 = channels > 1 ? buffer.getChannelData(1) : ch0;
  const frameSize = 4096;
  const sampleRate = buffer.sampleRate;

  for (let i = 0; i < buffer.length; i += frameSize) {
    const count = Math.min(frameSize, buffer.length - i);
    // Planar f32 layout: [ch0 samples..., ch1 samples...]
    const planar = new Float32Array(count * channels);
    planar.set(ch0.subarray(i, i + count), 0);
    if (channels > 1) {
      planar.set(ch1.subarray(i, i + count), count);
    }

    const timestampUs = Math.round((i / sampleRate) * 1_000_000);
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: count,
      numberOfChannels: channels,
      timestamp: timestampUs,
      data: planar,
    });

    encoder.encode(audioData);
    audioData.close();

    if ((i / frameSize) % 24 === 0) {
      onProgress?.(80 + Math.round((i / buffer.length) * 18));
      await new Promise((r) => setTimeout(r, 0));
    }
  }
}

export async function exportAudioBuffer(
  buffer: AudioBuffer,
  format: ExportFormat,
  quality: ExportQuality,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; extension: string }> {
  if (format === 'wav') {
    onProgress?.(90);
    const bitDepth = quality === 'studio' ? 24 : 16;
    const blob = encodeWav(buffer, bitDepth);
    onProgress?.(100);
    return { blob, extension: 'wav' };
  }

  if (format === 'mp3') {
    const blob = await encodeMp3(buffer, quality, onProgress);
    onProgress?.(100);
    return { blob, extension: 'mp3' };
  }

  if (format === 'ogg') {
    const blob = await encodeOgg(buffer, quality, onProgress);
    onProgress?.(100);
    return { blob, extension: 'ogg' };
  }

  const caps = await detectExportCapabilities();
  if (format === 'm4a' && caps.aacM4a) {
    const blob = await encodeWithWebCodecs(buffer, 'm4a', quality, onProgress);
    onProgress?.(100);
    return { blob, extension: 'm4a' };
  }

  if ((format === 'webm' || format === 'm4a') && caps.opusWebm) {
    const blob = await encodeWithWebCodecs(buffer, 'webm', quality, onProgress);
    onProgress?.(100);
    return { blob, extension: 'webm' };
  }

  // Fallback to OGG Vorbis if WebCodecs is unavailable in an older browser
  const fallbackBlob = await encodeOgg(buffer, quality, onProgress);
  onProgress?.(100);
  return { blob: fallbackBlob, extension: 'ogg' };
}

export function estimateFileSizeMb(
  durationSec: number,
  format: ExportFormat,
  quality: ExportQuality,
  sampleRate = 48000
): string {
  if (durationSec <= 0) return '0.0 MB';
  let bytesPerSec = 0;

  switch (format) {
    case 'wav':
      bytesPerSec = sampleRate * 2 * (quality === 'studio' ? 3 : 2);
      break;
    case 'mp3':
      bytesPerSec = ((quality === 'standard' ? 192 : quality === 'high' ? 256 : 320) * 1000) / 8;
      break;
    case 'ogg':
      bytesPerSec = ((quality === 'standard' ? 160 : quality === 'high' ? 224 : 320) * 1000) / 8;
      break;
    case 'm4a':
    case 'webm':
      bytesPerSec = ((quality === 'standard' ? 160 : quality === 'high' ? 256 : 320) * 1000) / 8;
      break;
  }

  const mb = (durationSec * bytesPerSec) / (1024 * 1024);
  return mb < 0.1 ? `${Math.max(1, Math.round(mb * 1024))} KB` : `${mb.toFixed(1)} MB`;
}
