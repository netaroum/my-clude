import { staticFile, type CalculateMetadataFunction } from "remotion";
import { CANVAS } from "./layout";
import { NARRATION_ANCHORS, type NarrationLine } from "./narration";

/**
 * BGMの音量設計（ギミック⑤）
 * - BGMファイルは npm run bgm で -14 LUFS に揃えてある
 * - ナレーション中は「ナレーションより DUCK_DB 小さく」、セリフの合間は「GAP_DB 小さく」まで戻す
 */
export const BGM_LUFS = -14;
export const DUCK_DB = 18; // 仕様は25〜28dBだが、スマホでBGMが聞こえなくなるため18dBに緩めている
export const GAP_DB = 8; // セリフの合間はBGMを持ち上げてテンポ感を出す
export const NO_VOICE_DB = -10; // ナレーションなしのときのBGM（-14 LUFS 基準からの増減）
const RAMP = 5; // 下げる・戻すのにかけるフレーム数

export type NarrationInfo = { loudness: number; durations: number[] };

const db = (x: number) => Math.pow(10, x / 20);

/** フレームごとのBGM音量（Remotion の volume コールバック用） */
export const bgmVolume = (
  frame: number,
  lines: NarrationLine[],
  info: NarrationInfo | null,
): number => {
  if (!info || lines.length === 0) return db(NO_VOICE_DB);
  const duck = db(info.loudness - DUCK_DB - BGM_LUFS);
  const gap = db(info.loudness - GAP_DB - BGM_LUFS);
  // 0 = セリフなし, 1 = セリフ中（前後 RAMP フレームで滑らかに）
  let e = 0;
  lines.forEach((l, i) => {
    const start = NARRATION_ANCHORS[l.anchor];
    const end = start + Math.ceil((info.durations[i] ?? 0) * CANVAS.fps);
    let v = 0;
    if (frame >= start && frame <= end) v = 1;
    else if (frame < start) v = 1 - (start - frame) / RAMP;
    else v = 1 - (frame - end) / RAMP;
    e = Math.max(e, Math.min(1, Math.max(0, v)));
  });
  return gap * (1 - e) + duck * e;
};

/** 書き出し前に public/<narrationDir>/manifest.json を読み、セリフの長さとラウドネスを props に入れる */
type WithNarration = { narrationDir: string; narrationInfo: NarrationInfo | null };

export const withNarrationInfo = <T extends WithNarration>(): CalculateMetadataFunction<T> => async ({ props }) => {
  if (!props.narrationDir) return { props: { ...props, narrationInfo: null } };
  const res = await fetch(staticFile(`${props.narrationDir}/manifest.json`));
  if (!res.ok) throw new Error(`${props.narrationDir}/manifest.json がありません。npm run narration を実行してください`);
  const m = (await res.json()) as { loudness: number; lines: { duration: number }[] };
  return { props: { ...props, narrationInfo: { loudness: m.loudness, durations: m.lines.map((l) => l.duration) } } };
};
