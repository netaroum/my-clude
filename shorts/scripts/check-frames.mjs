// 書き出し前検証：主要フレームを安全エリア重ね表示つきPNGで書き出す
// 使い方:
//   npm run check                                  （冒頭10.8秒）
//   npm run check:short                            （冒頭＋本編）
//   node scripts/check-frames.mjs --comp=DopaShort --props=scripts/props/manga-pr.json 12 15.6
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=");
const comp = opt("comp") ?? "DopaOpening";
const propsFile = opt("props");
const seconds = args.filter((a) => !a.startsWith("--")).map(Number).filter((n) => !Number.isNaN(n));

const DEFAULT_TIMES = {
  DopaOpening: [0.5, 2.5, 5.0, 8.5, 10.0],
  // 冒頭4ビート＋本編6シーン（各シーンの図解が出そろった時点）
  DopaShort: [0.5, 2.5, 6.8, 9.0, 12.0, 15.6, 18.8, 22.0, 24.7, 28.0],
};
const times = seconds.length ? seconds : DEFAULT_TIMES[comp] ?? [0.5, 2.5, 5.0];
const fps = 30;
const base = propsFile ? JSON.parse(readFileSync(propsFile, "utf8")) : {};
const outDir = `out/check/${comp}`;
mkdirSync(outDir, { recursive: true });

for (const withOverlay of [true, false]) {
  for (const t of times) {
    const name = `${outDir}/${t.toFixed(1)}s${withOverlay ? "_safe" : ""}.png`;
    execFileSync(
      "npx",
      [
        "remotion", "still", "src/index.ts", comp, name,
        `--frame=${Math.round(t * fps)}`,
        `--props=${JSON.stringify({ ...base, showSafeArea: withOverlay })}`,
      ],
      { stdio: "inherit" },
    );
  }
}
console.log(`${outDir}/ を目視確認してください（_safe 付きは安全エリア重ね表示）`);
