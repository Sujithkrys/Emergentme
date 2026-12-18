/**
 * Supabase Storage uploads (bucket MEDIA_BUCKET, public-read locally). Paths per contract:
 *   {projectId}/v{version}/frames/{sceneId}.png
 *   {projectId}/v{version}/video.mp4          (render quality "final")
 *   {projectId}/v{version}/video-preview.mp4  (render quality "preview", so it never replaces a final)
 *   {projectId}/v{version}/poster.jpg
 *   {projectId}/v{version}/vo-script.srt
 */
import fs from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const mediaPaths = {
  frame: (projectId: string, version: number, sceneId: string) => `${projectId}/v${version}/frames/${sceneId}.png`,
  video: (projectId: string, version: number, quality: "preview" | "final" = "final") =>
    `${projectId}/v${version}/${quality === "final" ? "video.mp4" : "video-preview.mp4"}`,
  poster: (projectId: string, version: number) => `${projectId}/v${version}/poster.jpg`,
  srt: (projectId: string, version: number) => `${projectId}/v${version}/vo-script.srt`,
};

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".srt": "application/x-subrip",
  ".wav": "audio/wav",
  ".json": "application/json",
};

export function contentTypeFor(file: string): string {
  return CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

/** Anything that can put a local file at a bucket path and return its public URL. */
export interface MediaStore {
  upload(localPath: string, remotePath: string, contentType?: string): Promise<string>;
}

export function publicUrl(supabaseUrl: string, bucket: string, remotePath: string): string {
  const encoded = remotePath.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${bucket}/${encoded}`;
}

export class SupabaseMediaStore implements MediaStore {
  private client: SupabaseClient;

  constructor(
    private supabaseUrl: string,
    secretKey: string,
    readonly bucket: string,
  ) {
    this.client = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  async upload(localPath: string, remotePath: string, contentType = contentTypeFor(localPath)): Promise<string> {
    const body = await fs.readFile(localPath);
    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { error } = await this.client.storage.from(this.bucket).upload(remotePath, body, {
        contentType,
        upsert: true,
        cacheControl: "60",
      });
      if (!error) return publicUrl(this.supabaseUrl, this.bucket, remotePath);
      lastErr = error;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
    const msg = lastErr instanceof Error ? lastErr.message : JSON.stringify(lastErr);
    throw new Error(`upload to ${this.bucket}/${remotePath} failed: ${msg}`);
  }

  /** Startup check: the bucket exists and the key works. */
  async check(): Promise<void> {
    const { error } = await this.client.storage.getBucket(this.bucket);
    if (error) throw new Error(`storage bucket "${this.bucket}" not reachable: ${error.message}`);
  }
}

/** Copies files into a local folder and returns file:// URLs (tests and local runs). */
export class LocalMediaStore implements MediaStore {
  readonly uploads: { localPath: string; remotePath: string; contentType: string; url: string }[] = [];
  constructor(private rootDir: string) {}
  async upload(localPath: string, remotePath: string, contentType = contentTypeFor(localPath)): Promise<string> {
    const dest = path.join(this.rootDir, ...remotePath.split("/"));
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(localPath, dest);
    const url = new URL(`file:///${dest.replace(/\\/g, "/").replace(/^\/+/, "")}`).href;
    this.uploads.push({ localPath, remotePath, contentType, url });
    return url;
  }
}
