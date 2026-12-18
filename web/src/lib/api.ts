// Client for the Mintframe backend (FastAPI). See docs/ARCHITECTURE.md, "Backend".
// The browser only talks to the backend; it never talks to Supabase directly.

import type { Project, ProjectStatus, Script, VideoSettings } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

/** Template ids the backend knows. `null` means a custom video. */
export type TemplateId = "saas-launch";

export interface CreateProjectInput {
  prompt: string;
  templateId: TemplateId | null;
  settings: VideoSettings;
}

/** One row of `GET /api/projects`. */
export interface ProjectSummary {
  id: string;
  title: string;
  status: ProjectStatus;
  posterUrl: string | null;
  updatedAt: string;
}

export interface Health {
  ok: boolean;
  directorMode: string;
  db: boolean | string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status, or 0 when the backend could not be reached */
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const DEFAULT_TIMEOUT_MS = 15_000;

async function request<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: { Accept: "application/json", ...(rest.body ? { "Content-Type": "application/json" } : {}), ...headers },
      cache: "no-store",
      signal: rest.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "Backend unreachable", 0);
  }
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { detail?: unknown; error?: unknown };
      const detail = body.detail ?? body.error;
      if (typeof detail === "string") message = detail;
    } catch {
      // not JSON; keep the status text
    }
    throw new ApiError(message, res.status);
  }
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ shape guard */

const EMPTY_SCRIPT: Script = {
  title: "",
  durationSec: 0,
  orientation: "Landscape",
  renderNote: "",
  language: "",
  concept: "",
  style: "",
  music: "",
  beats: [],
  approved: false,
};

/** Fill anything the backend left out, so a partial Project (e.g. while the spec is being written) renders. */
export function normalizeProject(raw: Partial<Project> & { id: string }): Project {
  return {
    ...raw,
    id: raw.id,
    title: raw.title || "Untitled video",
    credits: typeof raw.credits === "number" ? raw.credits : 100,
    chat: Array.isArray(raw.chat) ? raw.chat : [],
    script: { ...EMPTY_SCRIPT, ...(raw.script ?? {}) },
    frames: Array.isArray(raw.frames) ? raw.frames : [],
    scenes: Array.isArray(raw.scenes) ? raw.scenes : [],
    videos: Array.isArray(raw.videos) ? raw.videos : [],
    canvasVersion: typeof raw.canvasVersion === "number" ? raw.canvasVersion : 1,
  };
}

/* ------------------------------------------------------------------ endpoints */

/** `GET /api/health`; `null` when the backend is unreachable or unhealthy. */
export async function health(timeoutMs = 2500): Promise<Health | null> {
  try {
    const h = await request<Health>("/api/health", { timeoutMs });
    return h && h.ok ? h : null;
  } catch {
    return null;
  }
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const p = await request<Project>("/api/projects", {
    method: "POST",
    body: JSON.stringify(input),
    timeoutMs: 20_000,
  });
  return normalizeProject(p);
}

export async function getProject(id: string): Promise<Project> {
  return normalizeProject(await request<Project>(`/api/projects/${encodeURIComponent(id)}`));
}

export async function listProjects(timeoutMs = 4000): Promise<ProjectSummary[]> {
  const rows = await request<ProjectSummary[]>("/api/projects", { timeoutMs });
  return Array.isArray(rows) ? rows : [];
}

export async function sendMessage(id: string, text: string): Promise<Project> {
  const p = await request<Project>(`/api/projects/${encodeURIComponent(id)}/messages`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
  return normalizeProject(p);
}

/**
 * Live updates for one project over SSE (`event: project` carries the full Project).
 * The browser's EventSource retries dropped connections by itself; when it gives up
 * (server down, non-200 response) we reconnect with backoff, up to 30 s apart.
 * Returns an unsubscribe function.
 */
export function subscribeProject(id: string, onProject: (project: Project) => void): () => void {
  if (typeof window === "undefined" || typeof EventSource === "undefined") return () => {};

  let es: EventSource | null = null;
  let timer: number | undefined;
  let delay = 1000;
  let closed = false;

  const connect = () => {
    if (closed) return;
    es = new EventSource(`${API_URL}/api/projects/${encodeURIComponent(id)}/events`);
    es.addEventListener("open", () => {
      delay = 1000;
    });
    es.addEventListener("project", (e) => {
      try {
        const data = JSON.parse((e as MessageEvent<string>).data) as Project;
        if (data && data.id) onProject(normalizeProject(data));
      } catch {
        // ignore a malformed frame; the next change sends the full project again
      }
    });
    es.addEventListener("error", () => {
      if (closed || !es || es.readyState !== EventSource.CLOSED) return;
      es = null;
      timer = window.setTimeout(connect, delay);
      delay = Math.min(delay * 2, 30_000);
    });
  };

  connect();
  return () => {
    closed = true;
    window.clearTimeout(timer);
    es?.close();
    es = null;
  };
}

/** Supabase Storage serves a file as an attachment when `?download=` is added. */
export function downloadUrl(src: string, filename?: string): string {
  if (!src.includes("/storage/v1/object/public/")) return src;
  const sep = src.includes("?") ? "&" : "?";
  return `${src}${sep}download=${encodeURIComponent(filename ?? "")}`;
}
