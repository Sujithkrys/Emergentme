/** Writes generated/videospec.schema.json and generated/catalog.json (committed; read by the backend). */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCatalog } from "../src/catalog.js";
import { buildJsonSchema } from "../src/jsonschema.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "generated");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "videospec.schema.json"), `${JSON.stringify(buildJsonSchema(), null, 2)}\n`);
writeFileSync(join(outDir, "catalog.json"), `${JSON.stringify(buildCatalog(), null, 2)}\n`);
console.log(`wrote ${join("generated", "videospec.schema.json")} and ${join("generated", "catalog.json")}`);
