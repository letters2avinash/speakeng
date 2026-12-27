import { describe, it, expect } from "vitest";
import { resampleLinear, mixToMono, encodeWav, parseWav, TARGET_SAMPLE_RATE } from "@/lib/audio/wav";

describe("resampling", () => {
  it("keeps the duration when converting 48 kHz to 16 kHz", () => {
    const input = new Float32Array(48000); // one second
    const out = resampleLinear(input, 48000, 16000);
    expect(out.length).toBe(16000);
  });
  it("returns a copy when the rate is already right", () => {
    const input = Float32Array.from([0.1, 0.2, 0.3]);
    const out = resampleLinear(input, 16000, 16000);
    expect(out[0]).toBeCloseTo(0.1, 6);
    expect(out[2]).toBeCloseTo(0.3, 6);
    expect(out).not.toBe(input);
  });
  it("interpolates between neighbouring samples", () => {
    const out = resampleLinear(Float32Array.from([0, 1]), 2, 4);
    expect(out[1]).toBeCloseTo(0.5, 5);
  });
  it("rejects invalid rates", () => {
    expect(() => resampleLinear(new Float32Array(4), 0, 16000)).toThrow(RangeError);
  });
});

describe("mono mixdown", () => {
  it("averages stereo channels", () => {
    const out = mixToMono([Float32Array.from([1, -1]), Float32Array.from([0, 1])]);
    expect(Array.from(out)).toEqual([0.5, 0]);
  });
  it("rejects channels of different lengths", () => {
    expect(() => mixToMono([new Float32Array(2), new Float32Array(3)])).toThrow(RangeError);
  });
});

describe("WAV encoding and parsing", () => {
  it("writes a header that parses back to the same format and duration", () => {
    const samples = new Float32Array(TARGET_SAMPLE_RATE * 2); // two seconds of silence
    const wav = encodeWav(samples);
    const info = parseWav(wav);
    expect(info).toMatchObject({ sampleRate: 16000, channels: 1, bitsPerSample: 16, durationMs: 2000 });
    expect(wav.length).toBe(44 + samples.length * 2);
  });
  it("clamps samples to the 16-bit range", () => {
    const wav = encodeWav(Float32Array.from([2, -2]));
    const view = new DataView(wav.buffer, wav.byteOffset + 44, 4);
    expect(view.getInt16(0, true)).toBe(0x7fff);
    expect(view.getInt16(2, true)).toBe(-0x8000);
  });
  it("rejects files that are not WAV", () => {
    expect(() => parseWav(new Uint8Array(100))).toThrow(/not a WAV/);
  });
  it("rejects non-PCM or 8-bit audio", () => {
    const wav = encodeWav(new Float32Array(10));
    const bad = new Uint8Array(wav);
    new DataView(bad.buffer).setUint16(34, 8, true); // bits per sample = 8
    expect(() => parseWav(bad)).toThrow(/16-bit PCM/);
  });
});
