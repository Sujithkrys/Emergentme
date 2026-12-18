/**
 * What the job runner needs to render the video, importable from Node without React:
 * the composition id and the bundle entry point (relative to the worker/ directory).
 * Bundle with publicDir = worker/public so the OFL fonts are served.
 */
export const COMPOSITION_ID = "MintVideo";
export const VIDEO_ENTRY = "src/video/index.ts";
export const PUBLIC_DIR = "public";
