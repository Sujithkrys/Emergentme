/**
 * mintframe-spec CLI: JSON on stdin -> JSON on stdout.
 *   validate         -> { ok, errors, warnings, spec }
 *   timeline         -> buildTimeline output, or { ok: false, errors, warnings } if the spec is invalid
 *   fixture <name>   -> a sample spec (ledgerly | nimbus-ai | pulseboard); stdin is not read;
 *                       an unknown name gives { ok: false, errors }
 * Exit code 0 whenever JSON was written (including ok: false); 1 on a crash, 2 on an unknown command.
 */
import { FIXTURE_NAMES, getFixture } from "./fixtures.js";
import { normalizeSpec, validateSpec } from "./normalize.js";
import { buildTimeline } from "./timeline.js";
import { formatIssues, VideoSpecSchema } from "./spec.js";

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function out(value: unknown) {
  process.stdout.write(`${JSON.stringify(value)}\n`);
}

async function readJson(): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
  const text = await readStdin();
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    return { ok: false, error: `stdin is not valid JSON: ${(e as Error).message}` };
  }
}

async function main(argv: string[]): Promise<number> {
  const [cmd, arg] = argv;
  switch (cmd) {
    case "validate": {
      const input = await readJson();
      if (!input.ok) {
        out({ ok: false, errors: [input.error], warnings: [], spec: null });
        return 0;
      }
      out(validateSpec(input.value));
      return 0;
    }
    case "timeline": {
      const input = await readJson();
      if (!input.ok) {
        out({ ok: false, errors: [input.error], warnings: [] });
        return 0;
      }
      // Timeline only needs a schema-valid spec; lint errors are reported by validate.
      const parsed = VideoSpecSchema.safeParse(normalizeSpec(input.value));
      if (!parsed.success) {
        out({ ok: false, errors: formatIssues(parsed.error), warnings: [] });
        return 0;
      }
      out(buildTimeline(parsed.data));
      return 0;
    }
    case "fixture": {
      if (!arg || !(FIXTURE_NAMES as string[]).includes(arg)) {
        out({ ok: false, errors: [`unknown fixture "${arg ?? ""}"; use one of ${FIXTURE_NAMES.join(", ")}`], warnings: [] });
        return 0;
      }
      out(getFixture(arg));
      return 0;
    }
    default:
      process.stderr.write("usage: mintframe-spec <validate|timeline|fixture <name>>  (JSON on stdin, JSON on stdout)\n");
      return 2;
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    process.stderr.write(`${(err as Error)?.stack ?? String(err)}\n`);
    process.exitCode = 1;
  },
);
