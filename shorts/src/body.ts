import { sec, type SfxCue } from "./timeline";

/**
 * 本編（冒頭10.8秒の後）のシーン構成。
 * 1シーン = 主役1点。2.5〜3.6秒ごとに背景色を切り替えて、静止を1.5秒以上続けない。
 */
export type BodySceneId = "intro" | "step1" | "step2" | "step3" | "options" | "cta";

export const BODY_SCENES: { id: BodySceneId; duration: number; top: string; bottom: string }[] = [
  { id: "intro", duration: sec(2.5), top: "#7c3aed", bottom: "#2e1065" }, // バイオレット
  { id: "step1", duration: sec(3.2), top: "#f97316", bottom: "#7c2d12" }, // オレンジ
  { id: "step2", duration: sec(3.2), top: "#0ea5e9", bottom: "#0c4a6e" }, // スカイ
  { id: "step3", duration: sec(3.2), top: "#e11d48", bottom: "#4c0519" }, // ローズ
  { id: "options", duration: sec(2.8), top: "#16a34a", bottom: "#052e16" }, // グリーン
  { id: "cta", duration: sec(3.6), top: "#2563eb", bottom: "#1e1b4b" }, // ロイヤルブルー
];

/** 各シーンの開始フレーム（本編の先頭を0とする） */
export const sceneStart = (id: BodySceneId) => {
  let f = 0;
  for (const s of BODY_SCENES) {
    if (s.id === id) return f;
    f += s.duration;
  }
  throw new Error(`unknown scene ${id}`);
};

export const BODY_FRAMES = BODY_SCENES.reduce((sum, s) => sum + s.duration, 0);

/**
 * シーン内のイベント（シーン先頭からのフレーム）。映像と効果音の両方がこれを参照する。
 * label → 見出し → 図解パーツを約0.4秒間隔で順番に出す。
 */
export const EV = {
  label: 0,
  lines: 4,
  items: [16, 28, 40, 52] as const,
};

/** 本編の効果音（本編先頭からのフレーム） */
export const BODY_SFX: SfxCue[] = BODY_SCENES.flatMap((s) => {
  const at = sceneStart(s.id);
  const cues: SfxCue[] = [
    { at, file: "whoosh.wav", volume: 0.7 },
    { at: at + EV.lines, file: "pop.wav", volume: 0.9 },
  ];
  if (s.id === "step1" || s.id === "step2" || s.id === "step3" || s.id === "options") {
    for (const it of EV.items) cues.push({ at: at + it, file: "pop.wav", volume: 0.45 });
  }
  return cues;
});

/** ミニキャラが跳ねるタイミング（見出しの登場に合わせる） */
export const BODY_BOUNCES = BODY_SCENES.map((s) => sceneStart(s.id) + EV.lines);
