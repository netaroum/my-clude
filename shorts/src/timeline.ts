import { CANVAS } from "./layout";

/** 秒 → フレーム（30fps） */
export const sec = (s: number) => Math.round(s * CANVAS.fps);

/**
 * 冒頭10秒・4ビート構造（特典3のタイムテーブル）
 * 映像の出現フレームと効果音はどちらもこの定数を参照するので、ズレは常に0フレーム。
 */
export const BEAT = {
  hook: { from: sec(0), to: sec(2.2) },
  crisis: { from: sec(2.2), to: sec(4.5) },
  solution: { from: sec(4.5), to: sec(7.2) },
  hero: { from: sec(7.2), to: sec(10.8) },
} as const;

export const TOTAL_FRAMES = BEAT.hero.to; // 324フレーム = 10.8秒

/** 3連ポップバッジの出現タイミング */
export const BADGE_AT = [sec(4.8), sec(5.6), sec(6.4)] as const;

/** 効果音キュー（ファイルは public/sfx/ に置く。npm run sfx で仮の音を生成できる） */
export type SfxCue = { at: number; file: "pop.wav" | "whoosh.wav"; volume: number };

export const SFX_CUES: SfxCue[] = [
  { at: BEAT.hook.from + 2, file: "pop.wav", volume: 0.9 },
  { at: BEAT.crisis.from, file: "whoosh.wav", volume: 0.8 },
  ...BADGE_AT.map((at) => ({ at, file: "pop.wav" as const, volume: 0.9 })),
  { at: BEAT.hero.from, file: "whoosh.wav", volume: 0.85 },
];

/** 背景色の転換（ギミック③） */
export const BACKGROUNDS = [
  { from: BEAT.hook.from, top: "#371c6b", bottom: "#160b2e" }, // ディープパープル
  { from: BEAT.crisis.from, top: "#4a1235", bottom: "#1a0614" }, // 危機感のワインレッド
  { from: BEAT.solution.from, top: "#2563eb", bottom: "#1e1b4b" }, // ロイヤルブルー
  { from: BEAT.hero.from, top: "#06b6d4", bottom: "#1d4ed8" }, // シアンブルー
] as const;
