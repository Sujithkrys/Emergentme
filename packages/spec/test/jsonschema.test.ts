import Ajv2020 from "ajv/dist/2020.js";
import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIXTURES, buildJsonSchema } from "../src/index.js";

type Node = Record<string, unknown>;
const FORBIDDEN = ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "minItems", "maxItems", "pattern", "$ref", "$defs", "definitions", "oneOf", "$schema", "default"];

function walk(node: unknown, visit: (n: Node, path: string) => void, path = "#") {
  if (Array.isArray(node)) node.forEach((x, i) => walk(x, visit, `${path}/${i}`));
  else if (node && typeof node === "object") {
    visit(node as Node, path);
    for (const [k, v] of Object.entries(node)) {
      if (k === "properties") for (const [pk, pv] of Object.entries(v as Node)) walk(pv, visit, `${path}/properties/${pk}`);
      else if (k !== "enum") walk(v, visit, `${path}/${k}`);
    }
  }
}

describe("JSON Schema export", () => {
  const schema = buildJsonSchema();

  it("every object has additionalProperties false and every property required", () => {
    let objects = 0;
    walk(schema, (n, path) => {
      if (n.type === "object" || n.properties) {
        objects++;
        expect(n.additionalProperties, path).toBe(false);
        expect([...(n.required as string[])].sort(), path).toEqual(Object.keys(n.properties as Node).sort());
      }
    });
    expect(objects).toBeGreaterThan(20);
  });

  it("has no stripped constraints, refs, oneOf or type arrays; format only date-time", () => {
    walk(schema, (n, path) => {
      for (const k of FORBIDDEN) expect(k in n, `${path} has ${k}`).toBe(false);
      if ("format" in n) expect(n.format, path).toBe("date-time");
      if ("type" in n) expect(Array.isArray(n.type), `${path} type array`).toBe(false);
    });
  });

  it("scenes are an anyOf of 12 strict scene objects", () => {
    const items = ((schema.properties as Node).scenes as Node).items as Node;
    expect((items.anyOf as unknown[]).length).toBe(12);
  });

  it("accepts every fixture and rejects an extra key (ajv, draft 2020-12)", () => {
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    const validate = ajv.compile(schema);
    for (const [name, f] of Object.entries(FIXTURES)) expect(validate(f), `${name}: ${JSON.stringify(validate.errors)}`).toBe(true);
    const bad = structuredClone(FIXTURES.ledgerly) as unknown as Node;
    (bad.meta as Node).extra = 1;
    expect(validate(bad)).toBe(false);
  });

  it("generated/videospec.schema.json is up to date with the zod schema", () => {
    const file = new URL("../generated/videospec.schema.json", import.meta.url);
    expect(existsSync(file), "run npm run build").toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual(schema);
  });
});
