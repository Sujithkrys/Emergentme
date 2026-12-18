/**
 * JSON Schema export of the VideoSpec for Claude structured outputs (backend) and jsonschema validation.
 * Post-processing:
 * - strip numeric/length/count/pattern/format constraints (except format: date-time); zod + lint enforce them
 * - every object: additionalProperties false and every property required
 * - oneOf -> anyOf, type arrays -> anyOf, const -> single-value enum; no $schema, no $ref/$defs
 *   (everything inlined, no recursion). Matches the Claude structured-outputs JSON Schema subset:
 *   object/array/string/integer/number/boolean/null, enum, anyOf, additionalProperties false.
 */
import { z } from "zod";
import { VideoSpecSchema } from "./spec.js";

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

const STRIP = new Set([
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "pattern",
  "$schema",
  "$id",
  "default",
]);

function clean(node: Json): Json {
  if (Array.isArray(node)) return node.map(clean);
  if (node === null || typeof node !== "object") return node;
  const out: { [k: string]: Json } = {};
  for (const [k, v] of Object.entries(node)) {
    if (STRIP.has(k)) continue;
    if (k === "format" && v !== "date-time") continue;
    if (k === "oneOf") {
      out.anyOf = clean(v);
      continue;
    }
    if (k === "const") {
      out.enum = [clean(v)];
      continue;
    }
    if (k === "properties" && v && typeof v === "object" && !Array.isArray(v)) {
      const props: { [k: string]: Json } = {};
      for (const [pk, pv] of Object.entries(v)) props[pk] = clean(pv);
      out.properties = props;
      continue;
    }
    out[k] = clean(v);
  }
  // Type arrays (["string", "null"]) -> anyOf branches, the form Claude structured outputs documents.
  if (Array.isArray(out.type)) {
    const { type, description, title, ...rest } = out;
    const branches = (type as Json[]).map((t) => (t === "null" ? { type: "null" } : clean({ ...rest, type: t })));
    const replaced: { [k: string]: Json } = { anyOf: branches };
    if (description !== undefined) replaced.description = description;
    if (title !== undefined) replaced.title = title;
    return replaced;
  }
  if (out.type === "object" || out.properties !== undefined) {
    const props = (out.properties ?? {}) as { [k: string]: Json };
    out.type = "object";
    out.properties = props;
    out.required = Object.keys(props);
    out.additionalProperties = false;
  }
  return out;
}

export function buildJsonSchema(): Record<string, unknown> {
  const raw = z.toJSONSchema(VideoSpecSchema, { target: "draft-2020-12", unrepresentable: "throw", reused: "inline", cycles: "throw" }) as Json;
  const cleaned = clean(raw) as { [k: string]: Json };
  if (JSON.stringify(cleaned).includes("$ref")) throw new Error("JSON Schema must not contain $ref");
  return { title: "VideoSpec", ...cleaned };
}
