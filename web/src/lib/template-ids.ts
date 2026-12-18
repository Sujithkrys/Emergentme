import type { Template } from "./types";
import type { TemplateId } from "./api";

/**
 * Which backend template a gallery template maps to. The only backend template today is the
 * SaaS launch film, so marketing and explainer templates about a product or app use it and
 * everything else is a custom video (`null`). This is the one place that decides it.
 */
const PRODUCT_WORDS =
  /\b(app|apps|product|launch|saas|software|platform|dashboard|onboarding|integration|pricing|checkout|feature|features|workspace|subscription|data|support center|tour)\b/i;

export function templateIdFor(template: Pick<Template, "category" | "title" | "prompt">): TemplateId | null {
  if (template.category !== "marketing" && template.category !== "explainer") return null;
  return PRODUCT_WORDS.test(`${template.title} ${template.prompt}`) ? "saas-launch" : null;
}
