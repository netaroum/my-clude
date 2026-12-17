// 書き出し前検証：主要フレームを安全エリア重ね表示つきPNGで書き出す
// 使い方: npm run check  （秒数を変えるなら: npm run check -- 0.5 3 10）
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const seconds = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const times = seconds.length ? seconds : [0.5, 2.5, 5.0, 8.5, 10.0];
const fps = 30;
mkdirSync("out/check", { recursive: true });

for (const withOverlay of [true, false]) {
  for (const t of times) {
    const frame = Math.min(Math.round(t * fps), 323);
    const name = `out/check/${t.toFixed(1)}s${withOverlay ? "_safe" : ""}.png`;
    execFileSync(
      "npx",
      [
        "remotion", "still", "src/index.ts", "DopaOpening", name,
        `--frame=${frame}`,
        `--props=${JSON.stringify({ showSafeArea: withOverlay })}`,
      ],
      { stdio: "inherit" },
    );
  }
}
console.log("out/check/ を目視確認してください（_safe 付きは安全エリア重ね表示）");
