"use client";

import { encodeWav, mixToMono, resampleLinear, TARGET_SAMPLE_RATE } from "./wav";

/**
 * Browser-only: decodes a recording (webm, ogg or mp4) and returns 16 kHz mono 16-bit WAV.
 * Runs on the learner's phone, so uploads stay small. Used by the recorder.
 */
export async function recordingToWav(recording: Blob): Promise<{ wav: Blob; durationMs: number }> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await recording.arrayBuffer());
    const channels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) channels.push(decoded.getChannelData(c));
    const mono = mixToMono(channels);
    const resampled = resampleLinear(mono, decoded.sampleRate, TARGET_SAMPLE_RATE);
    const bytes = encodeWav(resampled, TARGET_SAMPLE_RATE);
    return {
      wav: new Blob([bytes as BlobPart], { type: "audio/wav" }),
      durationMs: Math.round((resampled.length / TARGET_SAMPLE_RATE) * 1000),
    };
  } finally {
    await ctx.close();
  }
}

export function preferredRecordingMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((m) => MediaRecorder.isTypeSupported(m));
}
