// 台本JSONの narration から音声を合成し、public/narration/<テーマ名>/ に保存する。
// 各行は次の行が始まるまでに言い切れるよう、長すぎるときは話す速度を自動で上げる。
//
// 使い方: npm run narration -- scripts/props/manga-pr.json
// 準備:   pip install pyopenjtalk numpy scipy（別のPythonを使うなら PYTHON=/path/to/python）
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const propsPath = process.argv[2] ?? "scripts/props/manga-pr.json";
const python = process.env.PYTHON ?? "python3";
const FPS = 30;
const BASE_SPEED = 1.15; // ショート向けに少し速め
const MAX_SPEED = 1.7; // これ以上速いと聞き取りにくい
const GAP = 4; // 次の行との間に空けるフレーム

// 映像と同じ定数からアンカー位置を取り出す
const bundled = await build({
  entryPoints: [join(root, "src/narration.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  logLevel: "silent",
});
const mod = await import(
  "data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64")
);
const { NARRATION_ANCHORS: anchors, NARRATION_END: end } = mod;

const props = JSON.parse(readFileSync(propsPath, "utf8"));
const lines = props.narration ?? [];
if (!lines.length) throw new Error(`${propsPath} に narration がありません`);

const name = basename(propsPath, ".json");
const outDir = join(root, "public/narration", name);
mkdirSync(outDir, { recursive: true });

const starts = lines.map((l) => {
  if (!(l.anchor in anchors)) throw new Error(`未知のアンカー: ${l.anchor}（使えるもの: ${Object.keys(anchors).join(", ")}）`);
  return anchors[l.anchor];
});

const synth = (file, speed, text) =>
  Number(execFileSync(python, [join(here, "tts.py"), file, String(speed), text]).toString().trim());

const manifest = [];
let problems = 0;
for (let i = 0; i < lines.length; i++) {
  const next = i + 1 < lines.length ? starts[i + 1] : end;
  const windowSec = (next - starts[i] - GAP) / FPS;
  const file = join(outDir, `${String(i).padStart(2, "0")}.wav`);
  let speed = BASE_SPEED;
  let dur = synth(file, speed, lines[i].text);
  for (let k = 0; k < 4 && dur > windowSec && speed < MAX_SPEED; k++) {
    speed = Math.min(MAX_SPEED, +(speed * (dur / windowSec) * 1.03).toFixed(3));
    dur = synth(file, speed, lines[i].text);
  }
  const fits = dur <= windowSec;
  if (!fits) problems++;
  manifest.push({ anchor: lines[i].anchor, text: lines[i].text, speed, duration: dur, window: +windowSec.toFixed(3), fits });
  console.log(
    `${fits ? "OK " : "NG "} ${lines[i].anchor.padEnd(8)} ${dur.toFixed(2)}s / 枠 ${windowSec.toFixed(2)}s  速度x${speed}  ${lines[i].text}`,
  );
}
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
if (problems) {
  console.error(`\n${problems}行が枠に収まりません。文言を短くするか、src/body.ts のシーンを長くしてください。`);
  process.exit(1);
}
console.log(`\n→ public/narration/${name}/ に保存しました`);
