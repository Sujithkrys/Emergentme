import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIXTURES, buildTimeline } from "../src/index.js";

const cli = fileURLToPath(new URL("../dist/cli.mjs", import.meta.url));
const run = (args: string[], input = "") => spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8" });

describe.skipIf(!existsSync(cli))("CLI (dist/cli.mjs)", () => {
  it("validate: ok fixture", () => {
    const r = run(["validate"], JSON.stringify(FIXTURES.ledgerly));
    expect(r.status).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out).toMatchObject({ ok: true, errors: [], warnings: [] });
    expect(out.spec).toEqual(FIXTURES.ledgerly);
  });

  it("validate: invalid spec still exits 0 with ok:false", () => {
    const bad = structuredClone(FIXTURES.ledgerly);
    bad.scenes[0]!.id = "s2";
    const r = run(["validate"], JSON.stringify(bad));
    expect(r.status).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.ok).toBe(false);
    expect(out.errors.length).toBeGreaterThan(0);
    const r2 = run(["validate"], "not json");
    expect(r2.status).toBe(0);
    expect(JSON.parse(r2.stdout).ok).toBe(false);
  });

  it("timeline: matches buildTimeline", () => {
    const r = run(["timeline"], JSON.stringify(FIXTURES.pulseboard));
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual(buildTimeline(FIXTURES.pulseboard));
  });

  it("fixture <name>", () => {
    const r = run(["fixture", "nimbus-ai"]);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual(FIXTURES["nimbus-ai"]);
    const r2 = run(["fixture", "nope"]);
    expect(r2.status).toBe(0);
    expect(JSON.parse(r2.stdout).ok).toBe(false);
  });

  it("unknown command exits nonzero", () => {
    expect(run(["frobnicate"]).status).not.toBe(0);
  });
});
