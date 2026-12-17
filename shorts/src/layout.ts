/**
 * 縦1080×1920 UI回避レイアウト座標（特典1の仕様をそのまま定数化）
 * プラットフォームのUIが変わったら、この1ファイルの数値だけを直せば全シーンに反映される。
 */
export const CANVAS = { width: 1080, height: 1920, fps: 30 } as const;

/** 最重要・中央安全エリア（主役1点集中） */
export const SAFE = { left: 60, right: 860, top: 200, bottom: 1350 } as const;

/** 決めコマ（サムネ候補）の見出しを収める箱。一覧サムネの上下約180pxクロップ対策 */
export const THUMB_SAFE = { left: 60, right: 860, top: 240, bottom: 1280 } as const;

/** 上部クロップ警戒帯：背景装飾・薄い帯のみ */
export const TOP_CROP_BAND = { top: 0, bottom: 200 } as const;

/** 右側UI危険帯（いいね・コメント・共有・保存）：x > 880 かつ y > 1050 */
export const RIGHT_UI_BAND = { left: 880, top: 1050 } as const;

/** 下部UI危険帯（チャンネル名・タイトル・概要欄）：y > 1350 */
export const BOTTOM_UI_BAND = { top: 1350 } as const;

/** 字幕・吹き出し・箇条書きの外枠（y <= 1340, x <= 860） */
export const CAPTION_LIMIT = { right: 860, bottom: 1340 } as const;

/** キャラクター定位置（主役でないとき）：左下安全域 */
export const MASCOT_ZONE = { left: 40, right: 320, top: 1040, bottom: 1330 } as const;
export const MASCOT_HEIGHT = 250; // 仕様：高さ200〜280px（画面高の約13%）

/** 安全エリアの中心（主役・エフェクトの基準点） */
export const SAFE_CENTER = {
  x: (SAFE.left + SAFE.right) / 2,
  y: (SAFE.top + SAFE.bottom) / 2,
} as const;
export type Box = { left: number; right: number; top: number; bottom: number };
export const SAFE_WIDTH = SAFE.right - SAFE.left;

/** 文字列の幅をem単位で概算（全角=1、半角=0.58） */
export const textUnits = (text: string) =>
  [...text].reduce((sum, ch) => sum + (/[\u0000-\u00ff]/.test(ch) ? 0.58 : 1), 0);

/**
 * 1行の文字が maxWidth に収まるフォントサイズを返す（フチ分を余白に取る）。
 * 90px以上の見出しは小さくしすぎない（仕様の補足ルール）ので minSize で下限を設ける。
 */
export const fitFontSize = (
  text: string | number,
  maxWidth: number,
  baseSize: number,
  minSize = 72,
): number => {
  const units = typeof text === "number" ? text : textUnits(text);
  const fitted = Math.floor((maxWidth - 24) / Math.max(units, 1));
  return Math.max(minSize, Math.min(baseSize, fitted));
};
