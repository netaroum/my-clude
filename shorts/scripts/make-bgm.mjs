// 映像のビート位置に合わせてオリジナルBGMを合成し、-14 LUFS に揃えて public/bgm/ に保存する
// 使い方: npm run bgm   （準備: pip install numpy scipy、別のPythonなら PYTHON=/path/to/python）
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadAnchors } from "./lib/anchors.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const python = process.env.PYTHON ?? "python3";
const { anchors, end, fps } = await loadAnchors();
const s = (f) => +(f / fps).toFixed(4);

const sections = {
  end: s(end),
  crisis: s(anchors.crisis),
  badges: s(anchors.badge1),
  hero: s(anchors.hero - 3), // 決めタイトルのビート頭
  body: s(anchors.intro),
  cta: s(anchors.cta),
};
const outDir = join(root, "public/bgm");
mkdirSync(outDir, { recursive: true });
const raw = join(outDir, "dopa-pop.raw.wav");
const out = join(outDir, "dopa-pop.wav");
execFileSync(python, [join(here, "bgm.py"), raw, JSON.stringify(sections)], { stdio: "inherit" });
// 音量の基準を -14 LUFS に揃える（ナレーションとの差は動画側で付ける）
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", out]);
execFileSync("rm", [raw]);
console.log(`→ public/bgm/dopa-pop.wav（区間: ${JSON.stringify(sections)}）`);
