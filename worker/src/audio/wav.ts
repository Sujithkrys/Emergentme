/** WAV read/write (PCM 16/24-bit and float 32), stereo 48 kHz in the engine. */
import { readFileSync, writeFileSync } from "node:fs";
import { SR, stereo, type Stereo } from "./synth.js";

/** Encode a stereo buffer as 24-bit PCM WAV (values clamped to [-1, 1)). */
export function encodeWav24(st: Stereo, sampleRate = SR): Buffer {
  const n = st.L.length;
  const bytes = n * 2 * 3;
  const buf = Buffer.alloc(44 + bytes);
  buf.write("RIFF", 0, "ascii");
  buf.writeUInt32LE(36 + bytes, 4);
  buf.write("WAVE", 8, "ascii");
  buf.write("fmt ", 12, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 6, 28);
  buf.writeUInt16LE(6, 32);
  buf.writeUInt16LE(24, 34);
  buf.write("data", 36, "ascii");
  buf.writeUInt32LE(bytes, 40);
  let o = 44;
  const MAX = 8388607;
  for (let i = 0; i < n; i++) {
    for (const ch of [st.L, st.R]) {
      let v = Math.round(ch[i] * MAX);
      if (v > MAX) v = MAX;
      else if (v < -MAX - 1) v = -MAX - 1;
      buf.writeIntLE(v, o, 3);
      o += 3;
    }
  }
  return buf;
}

export function writeWav24(path: string, st: Stereo, sampleRate = SR): void {
  writeFileSync(path, encodeWav24(st, sampleRate));
}

export interface DecodedWav {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  data: Stereo;
}

/** Decode a PCM 16/24/32-bit or float32 WAV. Mono is duplicated to both channels; >2 channels keep the first two. */
export function decodeWav(buf: Buffer): DecodedWav {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw new Error("not a RIFF/WAVE file");
  let p = 12;
  let fmt: { format: number; channels: number; rate: number; bits: number } | null = null;
  let dataStart = -1;
  let dataLen = 0;
  while (p + 8 <= buf.length) {
    const id = buf.toString("ascii", p, p + 4);
    const len = buf.readUInt32LE(p + 4);
    const body = p + 8;
    if (id === "fmt ") {
      let format = buf.readUInt16LE(body);
      if (format === 0xfffe && len >= 26) format = buf.readUInt16LE(body + 24); // WAVE_FORMAT_EXTENSIBLE subformat
      fmt = { format, channels: buf.readUInt16LE(body + 2), rate: buf.readUInt32LE(body + 4), bits: buf.readUInt16LE(body + 14) };
    } else if (id === "data") {
      dataStart = body;
      dataLen = Math.min(len, buf.length - body);
      break;
    }
    p = body + len + (len % 2);
  }
  if (!fmt || dataStart < 0) throw new Error("WAV is missing fmt or data chunk");
  const bps = fmt.bits / 8;
  const frames = Math.floor(dataLen / (bps * fmt.channels));
  const out = stereo(frames);
  const read = (off: number): number => {
    if (fmt!.format === 3) return fmt!.bits === 64 ? buf.readDoubleLE(off) : buf.readFloatLE(off);
    if (fmt!.bits === 16) return buf.readInt16LE(off) / 32768;
    if (fmt!.bits === 24) return buf.readIntLE(off, 3) / 8388608;
    if (fmt!.bits === 32) return buf.readInt32LE(off) / 2147483648;
    throw new Error(`unsupported WAV bit depth ${fmt!.bits}`);
  };
  for (let i = 0; i < frames; i++) {
    const base = dataStart + i * bps * fmt.channels;
    const l = read(base);
    out.L[i] = l;
    out.R[i] = fmt.channels > 1 ? read(base + bps) : l;
  }
  return { sampleRate: fmt.rate, channels: fmt.channels, bitsPerSample: fmt.bits, data: out };
}

export function readWav(path: string): DecodedWav {
  return decodeWav(readFileSync(path));
}
