/**
 * PCM WAV utilities. Pure functions, no browser APIs, so they run on the server and in tests.
 * Recordings are converted to 16 kHz, mono, 16-bit PCM (see DECISIONS.md D-018).
 */

export const TARGET_SAMPLE_RATE = 16000;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Linear resampling. Adequate for speech at 16 kHz; sibilants stay intact above 8 kHz. */
export function resampleLinear(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate <= 0 || toRate <= 0) throw new RangeError("sample rates must be positive");
  if (fromRate === toRate) return input.slice();
  const ratio = fromRate / toRate;
  const outLength = Math.max(0, Math.floor(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = input[idx] ?? 0;
    const b = input[idx + 1] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

/** Averages channels to mono. Channels must have equal length. */
export function mixToMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) throw new RangeError("no channels");
  if (channels.length === 1) return channels[0]!.slice();
  const len = channels[0]!.length;
  for (const c of channels) if (c.length !== len) throw new RangeError("channel lengths differ");
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let sum = 0;
    for (const c of channels) sum += c[i]!;
    out[i] = sum / channels.length;
  }
  return out;
}

/** Encodes mono float samples in [-1, 1] as a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Uint8Array {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

export type WavInfo = { sampleRate: number; channels: number; bitsPerSample: number; durationMs: number; dataBytes: number };

/** Reads a WAV header and validates it. Throws on anything that is not 16-bit PCM. */
export function parseWav(bytes: Uint8Array): WavInfo {
  if (bytes.length < 44) throw new Error("WAV too short");
  const str = (o: number, n: number) => String.fromCharCode(...bytes.subarray(o, o + n));
  if (str(0, 4) !== "RIFF" || str(8, 4) !== "WAVE") throw new Error("not a WAV file");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  let fmt: { channels: number; sampleRate: number; bits: number; format: number } | null = null;
  while (offset + 8 <= bytes.length) {
    const id = str(offset, 4);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      fmt = {
        format: view.getUint16(offset + 8, true),
        channels: view.getUint16(offset + 10, true),
        sampleRate: view.getUint32(offset + 12, true),
        bits: view.getUint16(offset + 22, true),
      };
    } else if (id === "data") {
      if (!fmt) throw new Error("data before fmt");
      if (fmt.format !== 1 || fmt.bits !== 16) throw new Error("only 16-bit PCM is accepted");
      const frameBytes = fmt.channels * 2;
      const dataBytes = Math.min(size, bytes.length - offset - 8);
      const frames = Math.floor(dataBytes / frameBytes);
      return {
        sampleRate: fmt.sampleRate,
        channels: fmt.channels,
        bitsPerSample: fmt.bits,
        durationMs: Math.round((frames / fmt.sampleRate) * 1000),
        dataBytes,
      };
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error("no data chunk");
}
