// src/narration.ts を esbuild でその場で読み込み、映像と同じタイミング定数を取り出す
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

export const loadAnchors = async () => {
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
  return { anchors: mod.NARRATION_ANCHORS, end: mod.NARRATION_END, fps: 30 };
};
