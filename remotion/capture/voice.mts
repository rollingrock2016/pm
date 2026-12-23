// Turns each scene's narration into speech with Microsoft Edge's neural
// voices, saved to public/voice/<id>.mp3. Sends only the narration text.
// Usage: node capture/voice.mts [id ...]

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const VOICE = "en-US-AndrewNeural";
const OUT = path.resolve(import.meta.dirname, "../public/voice");
const narration: Record<string, string> = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../src/narration.json"), "utf-8")
);

// How to say the names the voice would otherwise misread. The captions keep
// the written form.
const SAY: [RegExp, string][] = [
  [/\bapi\.ts\b/g, "A P I dot T S"],
  [/\bkanban\.ts\b/g, "kanban dot T S"],
  [/\bmain\.py\b/g, "main dot pie"],
  [/\b(AGENTS|ARCHITECTURE)\.md\b/g, "$1 dot M D"],
  [/\.env\b/g, "dot env"],
  [/\bNext\.js\b/g, "Next J S"],
  [/\bFastAPI\b/g, "Fast A P I"],
  [/\bUvicorn\b/g, "U V corn"],
  [/\buv\b/g, "U V"],
  [/\bnpm\b/g, "N P M"],
  [/\bdnd-kit\b/g, "D N D kit"],
  [/\bVitest\b/g, "Vee test"],
  [/\bpytest\b/g, "pie test"],
  [/\buseBoard\b/g, "use board"],
  [/\bmoveCard\b/g, "move card"],
  [/\bcardIds\b/g, "card I Ds"],
  [/\bCurrentUser\b/g, "current user"],
  [/\bcol-backlog\b/g, "col backlog"],
  [/\b401\b/g, "four oh one"],
  [/\b204\b/g, "two oh four"],
  [/\b200\b/g, "two hundred"],
];

const spoken = (text: string) => SAY.reduce((s, [pattern, say]) => s.replace(pattern, say), text);

const only = process.argv.slice(2);
const ids = only.length ? only : Object.keys(narration);
const unknown = ids.filter((id) => !(id in narration));
if (unknown.length) throw new Error(`Unknown narration ids: ${unknown.join(", ")}`);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The service closes the connection without audio when requests come too
// quickly, so they are spaced out, and retried after a pause if that happens.
const voice = async (id: string) => {
  for (let attempt = 1; ; attempt++) {
    try {
      execFileSync(
        "uvx",
        ["edge-tts", "--voice", VOICE, "--text", spoken(narration[id]), "--write-media", path.join(OUT, `${id}.mp3`)],
        { stdio: ["ignore", "ignore", "pipe"] }
      );
      return;
    } catch (error) {
      const stderr = String((error as { stderr?: Buffer }).stderr ?? "");
      if (attempt === 4 || !stderr.includes("ConnectionClosedBeforeAudio")) throw error;
      console.log(`  The service closed the connection. Retrying in ${attempt * 10} s`);
      await wait(attempt * 10_000);
    }
  }
};

mkdirSync(OUT, { recursive: true });
for (const id of ids) {
  console.log(`Voicing ${id}`);
  await voice(id);
  await wait(2000);
}
