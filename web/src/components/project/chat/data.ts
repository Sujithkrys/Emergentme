import { GRADIENTS as G } from "@/lib/mock-data";
import type { ChatItem, Project, ToolStep, ToolStepKind } from "@/lib/types";

/**
 * Extra demo conversation shown in the demo project, merged into `project.chat` after an anchor item.
 * It exists so every message type of the chat column is visible: markdown answers with lists, bold
 * leads and links, several video versions (the newest one with Polish / Upscale actions), a long
 * collapsible brief, a reply without a run header and the out-of-credits notice at the end.
 */
interface ChatExtra {
  /** Insert the items right after the chat item with this id */
  after: string;
  items: ChatItem[];
}

const EXTRAS: Record<string, ChatExtra[]> = {
  "lumen-launch": [
    {
      after: "c8",
      items: [
        {
          id: "x-c8-md",
          type: "agent-text",
          text: `[SPARK clips preview](#preview)

**Your checklist**

- **Characters and placement:** Maya and Spark match your sheets: plum cloak, dark visor and cyan eye slits. Maya stays on the left and Spark on the right in every shot.
- **Lines:** every line is spoken in the right order, and Maya's lip sync is her own.
- **Spark's voice:** its four lines use the same calm, dry voice in both clips, and its eyes glow while it talks.
- **No readable text:** the phone shows only its back or a soft glow, and the menu board is blank.

**Where it differs from your brief**

- **Shot timing:** the cuts land up to about half a second off your marks, so I timed the captions and name tag to the actual cuts.
- **Spark's hood:** in its close-ups the hood reaches into the top of the frame, so the top 30% isn't fully clear for your cards.`,
        },
      ],
    },
    {
      after: "c12",
      items: [
        { id: "x-u1", type: "user", text: "Go ahead under 22 credits", timestamp: "6 Dec, 11:41 PM" },
        {
          id: "x-r1",
          type: "agent-run",
          durationLabel: "5m 51s",
          summary: "Generated 3 video segments, Ran 6 commands, Used 4 tools",
          steps: [
            { id: "x-s1", kind: "skill", label: "Load skill" },
            { id: "x-s2", kind: "video", label: "Generated a video segment" },
            { id: "x-s3", kind: "video", label: "Generated a video segment" },
            { id: "x-s4", kind: "video", label: "Generated a video segment" },
            { id: "x-s5", kind: "voice", label: "Chose a voice" },
            { id: "x-s6", kind: "audio", label: "Generated audio" },
            { id: "x-s7", kind: "skill", label: "Sandbox copy" },
            { id: "x-s8", kind: "bash", label: "Execute bash streaming" },
            { id: "x-s9", kind: "canvas", label: "Updated the canvas" },
          ],
        },
        {
          id: "x-t1",
          type: "agent-text",
          text: `All five clips are done and cut together into the full 45-second reel, with the music bed, captions and the end card.

[SPARK Lumen Coffee reel](#reel)

**What's in this version**

- **Clips 3 to 5:** generated at 480p like the first two, with no retakes, so the whole stage stayed under 22 credits.
- **Music:** a warm lo-fi bed that ducks under every spoken line and swells on the end card.
- **End card:** the Lumen logo, the order-ahead line and the launch code, built in code so it stays sharp.

It's 9:16, 1080×1920 and 24 fps. Let me know what you'd like to change.`,
        },
        {
          id: "x-v2",
          type: "video-result",
          timestamp: "6 Dec '26, 11:56 PM",
          video: {
            id: "v2",
            title: "SPARK v1",
            version: 2,
            resolution: "1080p",
            durationLabel: "00:45",
            media: { gradient: G.cafe, aspect: 9 / 16 },
          },
        },
        {
          id: "x-u2",
          type: "user",
          timestamp: "7 Dec, 12:21 AM",
          text: `FINAL FIXES on the approved reel "SPARK v1" (45 s, 1080×1920, 24 fps).

CREDITS: Do NOT generate any new video clip. These are edit-only changes on the clips we already have.

1. Captions
- Make them 10% smaller, they now cover Maya's face in clip 3.
- Keep the soft dark shadow and the cyan "Spark".

2. Name tag
- Move "Spark · Lumen barista" up so it never overlaps the counter edge.

3. Music
- Lower the music bed by about 3 dB under every spoken line.
- Let it swell on the end card only.

4. End card
- Hold the end card 1 second longer.
- Make the launch code bigger and add a soft glow behind it.

Show me the result when it's done. Don't upscale yet.`,
        },
        {
          id: "x-r2",
          type: "agent-run",
          durationLabel: "6m 43s",
          summary: "Explored 3 files, Ran 5 commands, Used 2 tools",
          steps: [
            { id: "x-s10", kind: "read", label: "Read" },
            { id: "x-s11", kind: "read", label: "Read" },
            { id: "x-s12", kind: "read", label: "Read" },
            { id: "x-s13", kind: "file", label: "Bulk file writer" },
            { id: "x-s14", kind: "bash", label: "Execute bash streaming" },
            { id: "x-s15", kind: "canvas", label: "Updated the canvas" },
          ],
        },
        {
          id: "x-t2",
          type: "agent-text",
          text: `Done. All four fixes are in, with no new clips generated.

**What changed**

- **Captions:** 10% smaller, with the same shadow and cyan "Spark". They now sit clear of Maya's face in clip 3.
- **Name tag:** moved up, so it never touches the counter edge.
- **Music:** about 3 dB lower under every spoken line, and it swells only on the end card.
- **End card:** held 1 second longer, with a bigger launch code and a soft glow behind it.

The reel is still exactly 45 seconds: I trimmed the last clip by 1 second to make room for the longer end card. The upscale is ready whenever you want it.`,
        },
        {
          id: "x-v3",
          type: "video-result",
          timestamp: "7 Dec '26, 12:28 AM",
          video: {
            id: "v3",
            title: "SPARK v1",
            version: 3,
            resolution: "1080p",
            durationLabel: "00:45",
            media: { gradient: G.cafe, aspect: 9 / 16 },
          },
        },
        {
          id: "x-u3",
          type: "user",
          timestamp: "7 Dec, 12:40 AM",
          text: "I have 5.8 credits left. Can you do the 4K download for 5? It said 7 but I think it can fit.",
        },
        {
          id: "x-t3",
          type: "agent-text",
          text: `I can't promise the 4K upscale for 5 credits, so I haven't started it.

**Why:** the upscale estimates about 7 credits for this 45-second reel, and that doesn't include any headroom the job may need. With 5.8 credits it would most likely stop partway.

**Your options:**

1. **Download the 1080×1920 reel now:** [SPARK Lumen Coffee reel](#reel). That's full HD, which is what Reels, TikTok and Shorts play back at, so 4K won't look sharper there.
2. **Add a few credits (about 7–8 in total) and tell me.** I'll run the real 4K upscale on this exact reel and keep the current version as it is.

A free stretch to 4K on my side would only make the file bigger without adding any sharpness, so I don't recommend it.`,
        },
        { id: "x-u4", type: "user", text: "try it", timestamp: "7 Dec, 12:41 AM" },
        { id: "x-r3", type: "agent-run", durationLabel: "4s", steps: [] },
      ],
    },
  ],
};

/** The project's chat with this column's demo extras merged in after their anchors. */
export function chatWithExtras(project: Project): ChatItem[] {
  const extras = EXTRAS[project.id];
  if (!extras) return project.chat;
  const out: ChatItem[] = [];
  for (const item of project.chat) {
    out.push(item);
    for (const ex of extras) if (ex.after === item.id) out.push(...ex.items);
  }
  return out;
}

// ---------- tool-run helpers ----------

const PLURAL: Partial<Record<ToolStepKind, [string, string, string]>> = {
  read: ["Explored", "file", "files"],
  bash: ["Ran", "command", "commands"],
  video: ["Generated", "video segment", "video segments"],
};

/** "Explored 2 files, Ran 4 commands, Used 3 tools" from a run's steps, when the run has no summary. */
export function summarizeSteps(steps: ToolStep[]): string {
  const counts = new Map<string, number>();
  let tools = 0;
  for (const s of steps) {
    if (PLURAL[s.kind]) counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1);
    else tools += 1;
  }
  const parts: string[] = [];
  for (const [kind, n] of counts) {
    const [verb, one, many] = PLURAL[kind as ToolStepKind]!;
    parts.push(`${verb} ${n} ${n === 1 ? one : many}`);
  }
  if (tools) parts.push(`Used ${tools} ${tools === 1 ? "tool" : "tools"}`);
  return parts.join(", ");
}

const DEFAULT_DETAIL: Record<ToolStepKind, (label: string) => { title: string; body: string }> = {
  skill: (label) => ({ title: label, body: `{\n  "name": "video-scripts"\n}` }),
  read: () => ({ title: "Read", body: `{\n  "path": "/project/script.md",\n  "lines": "1-120"\n}` }),
  canvas: () => ({ title: "Update canvas", body: `{\n  "section": "script",\n  "action": "update"\n}` }),
  file: () => ({
    title: "Bulk file writer",
    body: `{\n  "files": [\n    "/project/captions.json",\n    "/project/timeline.json"\n  ]\n}`,
  }),
  video: () => ({
    title: "Video generation",
    body: `{\n  "model_variant": "standard",\n  "duration_s": 8,\n  "aspect": "9:16",\n  "resolution": "480p"\n}`,
  }),
  audio: () => ({ title: "Create audio", body: `{\n  "kind": "speech",\n  "voice": "spark_dry_v2"\n}` }),
  bash: () => ({
    title: "Execute bash streaming",
    body: `{\n  "command": "ffmpeg -i clips/concat.txt -c:v libx264 -r 24 out/reel.mp4"\n}`,
  }),
  voice: () => ({ title: "Choose voice", body: `{\n  "character": "Spark",\n  "voice": "spark_dry_v2"\n}` }),
  questions: () => ({ title: "Ask questions", body: `{\n  "questions": []\n}` }),
};

/** The detail block of a step: its own, or a representative one for steps that don't carry it. */
export function stepDetail(step: ToolStep): { title: string; body: string } {
  return step.detail ?? DEFAULT_DETAIL[step.kind](step.label);
}
