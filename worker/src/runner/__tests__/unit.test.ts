import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildTimeline, getFixture } from "@mintframe/spec";
import { decodeAudio } from "../../audio/ffmpeg.js";
import { stereo } from "../../audio/synth.js";
import { writeWav24 } from "../../audio/wav.js";
import { measureTruePeak, muxWithPeakCeiling, resolveFfBinaries, runBinary } from "../ffmpeg.js";
import { assertMediaUrls, isBrowserGone, parseQuality } from "../jobs.js";
import { isPermanent, posterScene, prepareSpec, stillFrame } from "../render.js";
import { contentTypeFor, mediaPaths, publicUrl } from "../storage.js";

describe("storage paths", () => {
  it("follows the contract layout", () => {
    expect(mediaPaths.frame("p1", 3, "s2")).toBe("p1/v3/frames/s2.png");
    expect(mediaPaths.video("p1", 3)).toBe("p1/v3/video.mp4");
    expect(mediaPaths.video("p1", 3, "preview")).toBe("p1/v3/video-preview.mp4");
    expect(mediaPaths.poster("p1", 3)).toBe("p1/v3/poster.jpg");
    expect(mediaPaths.srt("p1", 3)).toBe("p1/v3/vo-script.srt");
  });
  it("builds public URLs and content types", () => {
    expect(publicUrl("http://127.0.0.1:54321/", "media", "p1/v1/video.mp4")).toBe(
      "http://127.0.0.1:54321/storage/v1/object/public/media/p1/v1/video.mp4",
    );
    expect(contentTypeFor("a/b.PNG")).toBe("image/png");
    expect(contentTypeFor("poster.jpg")).toBe("image/jpeg");
    expect(contentTypeFor("video.mp4")).toBe("video/mp4");
    expect(contentTypeFor("vo-script.srt")).toBe("application/x-subrip");
  });
});

describe("render helpers", () => {
  it("parses render quality", () => {
    expect(parseQuality({})).toBe("final");
    expect(parseQuality({ quality: "preview" })).toBe("preview");
    expect(() => parseQuality({ quality: "4k" })).toThrow();
    try {
      parseQuality({ quality: "4k" });
    } catch (e) {
      expect(isPermanent(e)).toBe(true);
    }
  });

  it("picks still and poster frames from the timeline", () => {
    const spec = getFixture("ledgerly");
    const t = buildTimeline(spec);
    for (const s of t.scenes) {
      const f = stillFrame(s, t.totalFrames);
      expect(f).toBe(s.from + s.heroFrame);
      expect(f).toBeGreaterThanOrEqual(s.from);
      expect(f).toBeLessThan(s.from + s.durationInFrames);
    }
    expect(posterScene(t).type).toBe("logo-reveal");
    const noReveal = { ...t, scenes: t.scenes.filter((s) => s.type !== "logo-reveal") };
    expect(posterScene(noReveal).type).toBe("logo-outro");
  });

  it("rejects invalid specs as permanent errors", () => {
    const bad = getFixture("pulseboard") as unknown as { scenes: unknown[] };
    bad.scenes = bad.scenes.slice(0, 2);
    let err: unknown;
    try {
      prepareSpec(bad);
    } catch (e) {
      err = e;
    }
    expect(isPermanent(err)).toBe(true);
    expect(String(err)).toMatch(/spec is invalid/);
    const ok = prepareSpec(getFixture("pulseboard"));
    expect(ok.timeline.totalFrames).toBe(720);
  });
});

describe("isBrowserGone", () => {
  it("recognises a dead shared browser but not ordinary failures", () => {
    expect(isBrowserGone(new Error("Protocol error (Target.createTarget): Target closed. https://www.remotion.dev/docs/target-closed"))).toBe(true);
    expect(isBrowserGone(new Error("Session closed. Most likely the page has been closed."))).toBe(true);
    expect(isBrowserGone(new Error("spec failed validation"))).toBe(false);
  });
});

describe("assertMediaUrls", () => {
  const prefix = "http://127.0.0.1:54321/storage/v1/object/";
  const withUrls = (audioUrl: string | null, logo: string | null) => {
    const spec = getFixture("ledgerly");
    return {
      ...spec,
      voiceover: { ...spec.voiceover, mode: audioUrl ? ("upload" as const) : spec.voiceover.mode, audioUrl },
      brand: { ...spec.brand, logoAssetUrl: logo },
    };
  };
  it("accepts media in our own storage and specs without media", () => {
    expect(() => assertMediaUrls(withUrls(null, null), prefix)).not.toThrow();
    expect(() => assertMediaUrls(withUrls(`${prefix}public/media/p1/vo.wav`, `${prefix}public/media/p1/logo.png`), prefix)).not.toThrow();
  });
  it("refuses internal or foreign hosts as permanent errors", () => {
    for (const bad of [
      "http://169.254.169.254/latest/meta-data/x.m3u8",
      "http://localhost:5432/x.wav",
      "https://example.com/vo.wav",
      `${prefix}public/media/../../x.wav?y=1`,
      "not a url",
    ]) {
      let err: unknown;
      try {
        assertMediaUrls(withUrls(bad, null), prefix);
      } catch (e) {
        err = e;
      }
      expect(isPermanent(err), bad).toBe(true);
    }
    expect(() => assertMediaUrls(withUrls(null, "http://10.0.0.5/logo.png"), prefix)).toThrow(/logoAssetUrl/);
    expect(() => assertMediaUrls(withUrls(`${prefix}public/media/vo.wav`, null), null)).toThrow();
  });
});

describe("decodeAudio", () => {
  it("still decodes local files with the file-only protocol whitelist", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mint-dec-"));
    const file = path.join(dir, "tone.wav");
    const st = stereo(4800);
    for (let i = 0; i < st.L.length; i++) st.L[i] = st.R[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / 48000);
    writeWav24(file, st);
    const out = await decodeAudio(file);
    expect(out.L.length).toBe(4800);
    expect(Math.max(...out.L)).toBeGreaterThan(0.2);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("measureTruePeak", () => {
  it("reads the true peak of a file (used to keep the AAC encode under -1 dBTP)", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mint-tp-"));
    const file = path.join(dir, "tone.wav");
    const st = stereo(48000);
    for (let i = 0; i < st.L.length; i++) st.L[i] = st.R[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / 48000);
    writeWav24(file, st);
    const tp = await measureTruePeak(file);
    expect(tp).not.toBeNull();
    expect(tp!).toBeGreaterThan(-6.6);
    expect(tp!).toBeLessThan(-5.4);
    expect(await measureTruePeak(path.join(dir, "missing.wav"))).toBeNull();
    fs.rmSync(dir, { recursive: true, force: true });
  }, 30_000);
});

const BLACK_JPEG =
  "/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYyLjI4LjEwMgD/2wBDAAgUFBcUFxsbGxsbGyAeICEhISAgICAhISEkJCQqKiokJCQhISQkKCgqKi4vLisrKisvLzIyMjw8OTlGRkhWVmf/xABLAAEBAAAAAAAAAAAAAAAAAAAACAEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIABAAEAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AJ/AB//Z";

describe("muxWithPeakCeiling", () => {
  it("re-encodes a hot soundtrack until the AAC true peak is under the ceiling", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mint-mux-"));
    const ff = resolveFfBinaries();
    const videoPath = path.join(dir, "silent.mp4");
    // The bundled ffmpeg has no lavfi sources or rawvideo demuxer: loop a 16x16 black JPEG.
    const jpg = path.join(dir, "black.jpg");
    fs.writeFileSync(jpg, Buffer.from(BLACK_JPEG, "base64"));
    await runBinary(ff.ffmpeg, ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", "-loop", "1", "-framerate", "30", "-t", "2", "-i", jpg, "-c:v", "libx264", "-pix_fmt", "yuv420p", videoPath]);
    // Bright, clipped-square-ish content at -0.3 dBFS: the AAC encode overshoots above -1 dBTP.
    const audioPath = path.join(dir, "hot.wav");
    const st = stereo(96000);
    for (let i = 0; i < st.L.length; i++) {
      const x = Math.sin((2 * Math.PI * 997 * i) / 48000);
      st.L[i] = st.R[i] = 0.966 * Math.sign(x) * Math.min(1, Math.abs(x) * 4);
    }
    writeWav24(audioPath, st);
    const outPath = path.join(dir, "out.mp4");
    const retries: number[] = [];
    const tp = await muxWithPeakCeiling(ff, { videoPath, audioPath, outPath, durationSec: 2 }, -1, { onRetry: (r) => retries.push(r.gainDb) });
    expect(retries.length).toBeGreaterThan(0);
    expect(retries[0]).toBeLessThan(0);
    expect(tp).not.toBeNull();
    expect(tp!).toBeLessThanOrEqual(-1);
    fs.rmSync(dir, { recursive: true, force: true });
  }, 60_000);
});
