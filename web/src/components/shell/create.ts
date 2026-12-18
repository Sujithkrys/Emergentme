import type { TemplateId } from "@/lib/api";
import type { CreateMode } from "@/lib/types";

/** Extra context for starting a video from the Home page. */
export interface CreateOptions {
  /** Backend template; `null`/unset means a custom video */
  templateId?: TemplateId | null;
  /** Hero composer mode. Only "video" (or unset: ideas, templates, floating bar) creates a backend project. */
  mode?: CreateMode;
}
