import React from "react";
import { useCurrentFrame } from "remotion";
import { backOut, progress, tween } from "../easing";

export const FONT_FAMILY = "'Noto Sans JP', 'Hiragino Sans', sans-serif";

/** 極太二重フチ・キネティック文字の共通スタイル */
export const dopaText = (
  size: number,
  color = "#ffffff",
  stroke = Math.round(size * 0.14),
): React.CSSProperties => ({
  fontFamily: FONT_FAMILY,
  fontWeight: 900,
  fontSize: size,
  lineHeight: 1.18,
  color,
  WebkitTextStroke: `${stroke}px #111111`,
  paintOrder: "stroke fill",
  filter: "drop-shadow(0 14px 28px rgba(0,0,0,0.55))",
  whiteSpace: "nowrap",
  letterSpacing: "-0.02em",
});

/**
 * ギミック②：登場アニメーション付きの塊
 * - mode "pop"  : scale 0.6→1.0（back.out 2.2）
 * - mode "slam" : scale 1.45→1.0 で叩き込む＋小さな揺れ
 */
export const PopIn: React.FC<{
  at: number;
  mode?: "pop" | "slam";
  rotate?: number;
  fromX?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ at, mode = "pop", rotate = 0, fromX = 0, children, style }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const dur = mode === "pop" ? 12 : 8;
  const scale =
    mode === "pop"
      ? tween(frame, at, dur, 0.6, 1, backOut(2.2))
      : tween(frame, at, dur, 1.45, 1, backOut(1.4));
  const shake =
    mode === "slam" ? Math.sin((frame - at) * 2.6) * 10 * (1 - progress(frame, at + 6, 8)) : 0;
  const x = tween(frame, at, dur, fromX, 0, backOut(1.6));
  const opacity = progress(frame, at, 3);
  return (
    <div
      style={{
        transform: `translateX(${x + shake}px) scale(${scale}) rotate(${rotate}deg)`,
        opacity,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** カラー・ピルバッジ（3連ポップ用） */
export const PillBadge: React.FC<{ text: string; bg: string; size?: number }> = ({
  text,
  bg,
  size = 84,
}) => (
  <div
    style={{
      display: "inline-block",
      padding: `${size * 0.22}px ${size * 0.5}px`,
      borderRadius: 999,
      background: bg,
      border: "8px solid #111",
      boxShadow: "0 12px 0 #111, 0 24px 40px rgba(0,0,0,0.45)",
      ...dopaText(size, "#ffffff", Math.round(size * 0.16)),
      filter: undefined,
    }}
  >
    {text}
  </div>
);
